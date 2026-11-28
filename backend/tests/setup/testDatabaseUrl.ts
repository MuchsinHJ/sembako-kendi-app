/**
 * tests/setup/testDatabaseUrl.ts
 * URL database khusus test. Test API/unit membuat & menghapus data, jadi tidak boleh
 * menyentuh database dev (`DATABASE_URL`).
 *
 * Urutan: `TEST_DATABASE_URL` bila diisi, selain itu nama database dev + akhiran `_test`
 * (mis. `kendi_market` → `kendi_market_test`) pada server & kredensial yang sama.
 */
export const deriveTestDatabaseUrl = (env: NodeJS.ProcessEnv = process.env): string => {
  const explicit = env.TEST_DATABASE_URL?.trim();
  const source = explicit || env.DATABASE_URL;
  if (!source) {
    throw new Error('DATABASE_URL atau TEST_DATABASE_URL wajib diisi untuk menjalankan test.');
  }
  const url = new URL(source);
  if (!explicit) {
    const dbName = url.pathname.replace(/^\//, '');
    if (!dbName.endsWith('_test')) url.pathname = `/${dbName}_test`;
  }
  assertTestDatabaseUrl(url.toString());
  return url.toString();
};

/** Pengaman: tolak menjalankan test bila nama database tidak berakhiran `_test`. */
export const assertTestDatabaseUrl = (value: string): void => {
  const dbName = new URL(value).pathname.replace(/^\//, '');
  if (!dbName.endsWith('_test')) {
    throw new Error(
      `Test dibatalkan: database "${dbName}" bukan database test (harus berakhiran _test).`,
    );
  }
};
