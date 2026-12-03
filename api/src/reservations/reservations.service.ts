import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ReservationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ReservationsService {
  constructor(private prisma: PrismaService) {}

  async expireOverdueReservations() {
    const now = new Date();
    const expired = await this.prisma.reservation.findMany({
      where: {
        status: ReservationStatus.RESERVED,
        holdUntil: { lt: now },
      },
    });

    for (const res of expired) {
      await this.prisma.$transaction(async (tx) => {
        const updated = await tx.reservation.updateMany({
          where: { id: res.id, status: ReservationStatus.RESERVED },
          data: { status: ReservationStatus.EXPIRED },
        });

        if (updated.count > 0) {
          await tx.foodBatch.update({
            where: { id: res.batchId },
            data: { quantityAvailable: { increment: res.quantity } },
          });
        }
      });
    }
  }

  async claimBatch(claimantId: string, batchId: string, quantity: number) {
    if (quantity < 1) {
      throw new BadRequestException('Quantity must be at least 1');
    }

    await this.expireOverdueReservations();

    return this.prisma.$transaction(async (tx) => {
      const batch = await tx.foodBatch.findUnique({ where: { id: batchId } });
      if (!batch) {
        throw new NotFoundException('Food batch not found');
      }
      if (batch.expiresAt <= new Date()) {
        throw new BadRequestException('Food batch has expired');
      }

      const decremented = await tx.foodBatch.updateMany({
        where: {
          id: batchId,
          quantityAvailable: { gte: quantity },
        },
        data: {
          quantityAvailable: { decrement: quantity },
        },
      });

      if (decremented.count === 0) {
        throw new BadRequestException('Insufficient portions available');
      }

      return tx.reservation.create({
        data: {
          batchId,
          claimantId,
          quantity,
          status: ReservationStatus.RESERVED,
          holdUntil: new Date(Date.now() + 30 * 60 * 1000),
        },
        include: { batch: true },
      });
    });
  }

  async markPickedUp(reservationId: string, userId: string) {
    const reservation = await this.prisma.reservation.findUnique({
      where: { id: reservationId },
      include: { batch: true },
    });
    if (!reservation) throw new NotFoundException('Reservation not found');

    const isOwner = reservation.claimantId === userId || reservation.batch.vendorId === userId;
    if (!isOwner) throw new ForbiddenException('Not authorized to update this reservation');

    if (reservation.status !== ReservationStatus.RESERVED) {
      throw new BadRequestException(`Cannot mark ${reservation.status} reservation as picked up`);
    }

    return this.prisma.reservation.update({
      where: { id: reservationId },
      data: { status: ReservationStatus.PICKED_UP },
      include: { batch: true },
    });
  }

  async findMine(userId: string) {
    await this.expireOverdueReservations();
    return this.prisma.reservation.findMany({
      where: { claimantId: userId },
      include: { batch: { include: { vendor: { select: { name: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getImpactSummary() {
    const activeReservations = await this.prisma.reservation.findMany({
      where: {
        status: { in: [ReservationStatus.RESERVED, ReservationStatus.PICKED_UP] },
      },
      include: { batch: true },
    });

    const totalKgRescued = Number(
      activeReservations
        .reduce((sum, r) => sum + r.quantity * r.batch.weightKgPerUnit, 0)
        .toFixed(2),
    );
    const co2SavedKg = Number((totalKgRescued * 2.5).toFixed(2));

    return {
      totalKgRescued,
      co2SavedKg,
      rescuedCount: activeReservations.length,
    };
  }
}