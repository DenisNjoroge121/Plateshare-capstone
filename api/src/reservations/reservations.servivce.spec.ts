import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ReservationsService } from './reservations.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('ReservationsService', () => {
  let service: ReservationsService;

  const txMock = {
    foodBatch: {
      findUnique: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn(),
    },
    reservation: {
      create: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  const prismaMock = {
    $transaction: jest.fn((cb) => cb(txMock)),
    reservation: {
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prismaMock.reservation.findMany.mockResolvedValue([]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReservationsService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<ReservationsService>(ReservationsService);
  });

  it('throws NotFoundException when batch does not exist', async () => {
    txMock.foodBatch.findUnique.mockResolvedValue(null);

    await expect(service.claimBatch('user-1', 'missing-id', 1)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('throws BadRequestException when batch is expired', async () => {
    txMock.foodBatch.findUnique.mockResolvedValue({
      id: 'batch-1',
      quantityAvailable: 5,
      expiresAt: new Date(Date.now() - 10_000),
    });

    await expect(service.claimBatch('user-1', 'batch-1', 1)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('throws BadRequestException when conditional decrement fails (insufficient stock)', async () => {
    txMock.foodBatch.findUnique.mockResolvedValue({
      id: 'batch-1',
      quantityAvailable: 1,
      expiresAt: new Date(Date.now() + 3_600_000),
    });
    txMock.foodBatch.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.claimBatch('user-1', 'batch-1', 2)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('decrements quantity and creates a reservation on valid claim', async () => {
    txMock.foodBatch.findUnique.mockResolvedValue({
      id: 'batch-1',
      quantityAvailable: 5,
      expiresAt: new Date(Date.now() + 3_600_000),
    });
    txMock.foodBatch.updateMany.mockResolvedValue({ count: 1 });
    txMock.reservation.create.mockResolvedValue({
      id: 'res-1',
      batchId: 'batch-1',
      claimantId: 'user-1',
      quantity: 2,
      status: 'RESERVED',
    });

    const result = await service.claimBatch('user-1', 'batch-1', 2);

    expect(txMock.foodBatch.updateMany).toHaveBeenCalledWith({
      where: { id: 'batch-1', quantityAvailable: { gte: 2 } },
      data: { quantityAvailable: { decrement: 2 } },
    });
    expect(result.status).toBe('RESERVED');
  });
});