/**
 * tests/setup/env.ts (Jest `setupFiles`)
 * Dijalankan sebelum modul aplikasi dimuat: arahkan Prisma ke database test.
 * `dotenv/config` di `src/config/env.ts` tidak menimpa variabel yang sudah ada.
 */
import dotenv from 'dotenv';
import { deriveTestDatabaseUrl } from './testDatabaseUrl.js';

dotenv.config({ quiet: true });
process.env.DATABASE_URL = deriveTestDatabaseUrl(process.env);
