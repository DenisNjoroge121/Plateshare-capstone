// api/src/batches/batches.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class BatchesService {
  constructor(private prisma: PrismaService) {}

  create(
    vendorId: string,
    data: {
      title: string;
      description: string;
      quantity: number;
      weightKgPerUnit?: number;
      expiresAt: string;
    },
  ) {
    return this.prisma.foodBatch.create({
      data: {
        title: data.title,
        description: data.description,
        quantityTotal: data.quantity,
        quantityAvailable: data.quantity,
        weightKgPerUnit: data.weightKgPerUnit ?? 0.5,
        expiresAt: new Date(data.expiresAt),
        vendorId,
      },
      include: { vendor: { select: { id: true, name: true } } },
    });
  }

  findAllActive() {
    return this.prisma.foodBatch.findMany({
      where: {
        expiresAt: { gt: new Date() },
        quantityAvailable: { gt: 0 },
      },
      include: { vendor: { select: { id: true, name: true } } },
      orderBy: { expiresAt: 'asc' },
    });
  }
}