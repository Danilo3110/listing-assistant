// `npm run db:seed`: creates the owner's account from .env. Everyone else joins with an invitation
// link the owner makes in the app.
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from 'better-auth/crypto';
import { PrismaClient } from '../src/generated/prisma/client';

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function seedOwner() {
  const { ADMIN_NAME = 'Owner', ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) in .env first.');
  }

  const user = await db.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { name: ADMIN_NAME, role: 'owner' },
    create: {
      id: randomUUID(),
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      emailVerified: true,
      role: 'owner',
    },
  });

  // Better Auth keeps the password hash on a "credential" account linked to the user,
  // the same way its own sign-up does.
  const password = await hashPassword(ADMIN_PASSWORD);
  const account = await db.account.findFirst({
    where: { userId: user.id, providerId: 'credential' },
  });
  if (account) {
    await db.account.update({ where: { id: account.id }, data: { password } });
  } else {
    await db.account.create({
      data: {
        id: randomUUID(),
        accountId: user.id,
        providerId: 'credential',
        userId: user.id,
        password,
      },
    });
  }

  await db.settings.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
  console.log(`Account ready: ${ADMIN_EMAIL}`);
}

seedOwner().finally(() => db.$disconnect());
