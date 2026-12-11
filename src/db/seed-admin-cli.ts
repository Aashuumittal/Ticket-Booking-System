import 'dotenv/config';
import { createPool } from './pool';
import { seedAdmin } from './seed-admin';

// CLI entry point: npm run seed:admin
// Reads ADMIN_EMAIL and ADMIN_PASSWORD from the environment (or .env).
async function main(): Promise<void> {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (see .env.example) before seeding.');
  }
  if (password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters.');
  }

  const pool = createPool();
  try {
    const result = await seedAdmin(pool, email, password);
    console.log(result.created ? `Created admin ${email}` : `Admin ${email} already exists; nothing changed.`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
