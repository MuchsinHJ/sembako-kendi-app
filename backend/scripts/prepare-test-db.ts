/**
 * scripts/prepare-test-db.ts — `npm run test:db:prepare`
 * Membuat (bila belum ada) dan memigrasi database test terpisah dari database dev.
 * Aman diulang: `prisma migrate deploy` hanya menjalankan migrasi yang belum diterapkan.
 */
import 'dotenv/config';
import { execSync } from 'node:child_process';
import { deriveTestDatabaseUrl } from '../tests/setup/testDatabaseUrl.js';

const url = deriveTestDatabaseUrl(process.env);
const dbName = new URL(url).pathname.slice(1);
console.log(`Menyiapkan database test: ${dbName}`);
execSync('npx prisma migrate deploy', {
  stdio: 'inherit',
  env: { ...process.env, DATABASE_URL: url },
});
