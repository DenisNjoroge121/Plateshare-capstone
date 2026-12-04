import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Reservations E2E', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let vendorToken: string;
  let claimantToken: string;
  let batchId: string;

  const runId = Date.now();
  const vendorEmail = `vendor-${runId}@test.app`;
  const claimantEmail = `claimant-${runId}@test.app`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    prisma = app.get(PrismaService);

    const vendorRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: vendorEmail,
        password: 'Password123!',
        name: 'E2E Bakery',
        role: 'VENDOR',
      })
      .expect(201);
    vendorToken = vendorRes.body.accessToken;

    const claimantRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: claimantEmail,
        password: 'Password123!',
        name: 'E2E Shelter',
        role: 'CLAIMANT',
      })
      .expect(201);
    claimantToken = claimantRes.body.accessToken;
  });

  afterAll(async () => {
    if (batchId) {
      await prisma.reservation.deleteMany({ where: { batchId } });
      await prisma.foodBatch.deleteMany({ where: { id: batchId } });
    }
    await prisma.user.deleteMany({
      where: { email: { in: [vendorEmail, claimantEmail] } },
    });
    await app.close();
  });

  it('creates a batch, claims remaining stock, and rejects over-claiming', async () => {
    const batchRes = await request(app.getHttpServer())
      .post('/batches')
      .set('Authorization', `Bearer ${vendorToken}`)
      .send({
        title: 'E2E Bread Batch',
        description: 'Fresh loaves',
        quantity: 2,
        weightKgPerUnit: 0.5,
        expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      })
      .expect(201);

    batchId = batchRes.body.id;

    await request(app.getHttpServer())
      .post('/reservations')
      .set('Authorization', `Bearer ${claimantToken}`)
      .send({ batchId, quantity: 2 })
      .expect(201);

    await request(app.getHttpServer())
      .post('/reservations')
      .set('Authorization', `Bearer ${claimantToken}`)
      .send({ batchId, quantity: 1 })
      .expect(400);
  });
});