// Development seed data. Run with `pnpm db:seed` (or as part of `pnpm db:reset`).
// Creates one demo account so the application can be explored immediately.
// Refuses to run in production.

import { auth } from './modules/identity/auth.js';
import { env } from './platform/config/env.js';
import { prisma } from './platform/database/prisma.js';

const DEMO = {
  name: 'Demo User',
  email: 'demo@orbit.local',
  // A development-only credential for a local database. Not a secret.
  password: 'orbit-demo-password',
  timezone: 'Asia/Kolkata',
};

async function main() {
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed a production database.');
  }

  const existing = await prisma.user.findUnique({ where: { email: DEMO.email } });
  if (existing) {
    console.log(`✓ demo user already exists (${DEMO.email})`);
    return;
  }

  // Go through Better Auth so the password is hashed exactly as a real sign-up would.
  await auth.api.signUpEmail({
    body: { name: DEMO.name, email: DEMO.email, password: DEMO.password },
  });
  await prisma.user.update({ where: { email: DEMO.email }, data: { timezone: DEMO.timezone } });
  console.log(`✓ created demo user: ${DEMO.email} / ${DEMO.password}`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
