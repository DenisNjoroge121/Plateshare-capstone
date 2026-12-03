import 'dotenv/config';
import { PrismaClient, Role } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as bcrypt from 'bcrypt';

const pool = new Pool({ connectionString: process.env.DATABASE_URL! });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const passwordHash = await bcrypt.hash('Password123!', 10);

  const vendor = await prisma.user.upsert({
    where: { email: 'bakery@plateshare.app' },
    update: {},
    create: {
      email: 'bakery@plateshare.app',
      passwordHash,
      name: 'Sunrise Bakery',
      role: Role.VENDOR,
    },
  });

  await prisma.user.upsert({
    where: { email: 'shelter@plateshare.app' },
    update: {},
    create: {
      email: 'shelter@plateshare.app',
      passwordHash,
      name: 'Hope Community Kitchen',
      role: Role.CLAIMANT,
    },
  });

  const existingBatches = await prisma.foodBatch.count();
  if (existingBatches === 0) {
    const inThreeHours = new Date(Date.now() + 3 * 60 * 60 * 1000);
    const inSixHours = new Date(Date.now() + 6 * 60 * 60 * 1000);

    await prisma.foodBatch.createMany({
      data: [
        {
          title: 'Artisan Sourdough & Rye Loaves',
          description: 'Baked this morning; unsold end-of-day loaves.',
          quantityTotal: 12,
          quantityAvailable: 12,
          weightKgPerUnit: 0.8,
          expiresAt: inThreeHours,
          vendorId: vendor.id,
        },
        {
          title: 'Vegetable & Lentil Meal Boxes',
          description: 'Chilled hot-bar portions packed in compostable trays.',
          quantityTotal: 18,
          quantityAvailable: 18,
          weightKgPerUnit: 0.45,
          expiresAt: inThreeHours,
          vendorId: vendor.id,
        },
        {
          title: 'Cinnamon Rolls & Fruit Danishes',
          description: 'Fresh pastry tray ready for evening pickup.',
          quantityTotal: 10,
          quantityAvailable: 10,
          weightKgPerUnit: 0.2,
          expiresAt: inSixHours,
          vendorId: vendor.id,
        },
      ],
    });
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });