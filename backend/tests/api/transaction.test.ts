/**
 * tests/api/transaction.test.ts
 * API tests untuk transaction endpoints (AC-04 hingga AC-08)
 */

import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/config/db.js';
import { TEST_USER, ensureTestUser } from '../helpers/testUser.js';

let authToken: string;
let testProductId: string;

beforeAll(async () => {
  // Pastikan user seed tersedia (tidak bergantung pada urutan suite lain)
  await ensureTestUser();

  // Login untuk mendapat token
  const loginRes = await request(app).post('/api/v1/auth/login').send({
    email: TEST_USER.email,
    password: TEST_USER.password,
  });

  authToken = loginRes.body.data.accessToken;

  // Create test product
  const productRes = await request(app)
    .post('/api/v1/products')
    .set('Authorization', `Bearer ${authToken}`)
    .send({
      nama: 'Test Product for Transaction',
      kategori: 'Test',
      hargaJual: '10000',
      hargaModal: '5000',
      stok: 100,
      stokMinimum: 10,
    });

  testProductId = productRes.body.data.id;
});

afterAll(async () => {
  // Cleanup
  // Hanya transaksi yang memuat produk test ini (bukan seluruh transaksi user).
  const ownIds = (
    await prisma.transaction.findMany({
      where: { items: { some: { productId: testProductId } } },
      select: { id: true },
    })
  ).map((t) => t.id);
  await prisma.paymentHistory.deleteMany({ where: { transactionId: { in: ownIds } } });
  await prisma.detailTransaction.deleteMany({ where: { transactionId: { in: ownIds } } });
  await prisma.transaction.deleteMany({ where: { id: { in: ownIds } } });

  await prisma.product.deleteMany({
    where: { id: testProductId },
  });
});

describe('Transaction API (AC-04 hingga AC-08)', () => {
  describe('POST /transactions - Create Transaction', () => {
    it('AC-04: Berhasil membuat transaksi LUNAS', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          uangDiterima: 20000,
          items: [
            {
              productId: testProductId,
              jumlah: 2,
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.statusPembayaran).toBe('LUNAS');
      expect(res.body.data.statusTransaksi).toBe('AKTIF');
      expect(res.body.data.total).toBe('20000');
      expect(res.body.data.uangDiterima).toBe('20000');
      expect(res.body.data.kembalian).toBe('0');
      expect(res.body.data.sisaSaldoUtang).toBeNull();
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].jumlah).toBe(2);
    });

    it('FR-20: Uang diterima melebihi total → LUNAS dengan kembalian', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          uangDiterima: 50000,
          items: [{ productId: testProductId, jumlah: 2 }], // total 20.000
        });

      expect(res.status).toBe(201);
      expect(res.body.data.total).toBe('20000');
      expect(res.body.data.uangDiterima).toBe('50000');
      expect(res.body.data.kembalian).toBe('30000');
      expect(res.body.data.statusPembayaran).toBe('LUNAS');
      expect(res.body.data.sisaSaldoUtang).toBeNull();
    });

    it('FR-20: Uang diterima kurang dari total → UTANG dengan sisa saldo', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          uangDiterima: 10000,
          namaPembeli: 'Siti',
          items: [{ productId: testProductId, jumlah: 3 }], // total 30.000
        });

      expect(res.status).toBe(201);
      expect(res.body.data.total).toBe('30000');
      expect(res.body.data.uangDiterima).toBe('10000');
      expect(res.body.data.kembalian).toBeNull();
      expect(res.body.data.statusPembayaran).toBe('UTANG');
      expect(res.body.data.sisaSaldoUtang).toBe('20000');
    });

    it('AC-05: Berhasil membuat transaksi UTANG dengan nama dan nomor HP', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          uangDiterima: 0,
          namaPembeli: 'Siti',
          noHpPembeli: '081234567890',
          items: [
            {
              productId: testProductId,
              jumlah: 3,
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.statusPembayaran).toBe('UTANG');
      expect(res.body.data.namaPembeli).toBe('Siti');
      expect(res.body.data.noHpPembeli).toBe('081234567890');
      expect(res.body.data.total).toBe('30000');
      expect(res.body.data.uangDiterima).toBe('0');
      expect(res.body.data.sisaSaldoUtang).toBe('30000');
    });

    it('AC-05: BR-08 - Transaksi UTANG tanpa nama pembeli ditolak', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          uangDiterima: 0,
          noHpPembeli: '081234567890',
          items: [
            {
              productId: testProductId,
              jumlah: 1,
            },
          ],
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BUSINESS_RULE_VIOLATION');
    });

    it('AC-05: BR-08 - Transaksi UTANG tanpa nomor HP berhasil (noHpPembeli opsional)', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          uangDiterima: 0,
          namaPembeli: 'Budi Tanpa HP',
          items: [
            {
              productId: testProductId,
              jumlah: 1,
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.namaPembeli).toBe('Budi Tanpa HP');
      expect(res.body.data.noHpPembeli).toBeNull();
      expect(res.body.data.statusPembayaran).toBe('UTANG');
    });

    it('AC-04: BR-05 - Stok tidak mencukupi ditolak', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          uangDiterima: 0,
          namaPembeli: 'Stok Kurang',
          items: [
            {
              productId: testProductId,
              jumlah: 9999, // Melebihi stok
            },
          ],
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BUSINESS_RULE_VIOLATION');
    });

    it('Transaksi tanpa items ditolak', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          uangDiterima: 20000,
          items: [],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('Transaksi tanpa uangDiterima ditolak', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          items: [{ productId: testProductId, jumlah: 1 }],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('uangDiterima negatif ditolak', async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          uangDiterima: -1,
          items: [{ productId: testProductId, jumlah: 1 }],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('Transaksi tanpa autentikasi ditolak', async () => {
      const res = await request(app).post('/api/v1/transactions').send({
        uangDiterima: 20000,
        items: [
          {
            productId: testProductId,
            jumlah: 1,
          },
        ],
      });

      expect(res.status).toBe(401);
    });
  });

  describe('GET /transactions - List Transactions', () => {
    beforeAll(async () => {
      // Create test transactions
      await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          uangDiterima: 10000,
          items: [{ productId: testProductId, jumlah: 1 }],
        });

      await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          uangDiterima: 0,
          namaPembeli: 'Test Buyer',
          noHpPembeli: '081234567890',
          items: [{ productId: testProductId, jumlah: 2 }],
        });
    });

    it('AC-06: List transaksi dengan pagination', async () => {
      const res = await request(app)
        .get('/api/v1/transactions?page=1&limit=10')
        .set('Authorization', `Bearer ${authToken}`);

      if (res.status !== 200) {
        console.log('Error response:', JSON.stringify(res.body, null, 2));
      }
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.data).toBeInstanceOf(Array);
      expect(res.body.data.pagination).toBeDefined();
      expect(res.body.data.pagination.page).toBe(1);
      expect(res.body.data.pagination.limit).toBe(10);
    });

    it('AC-06: Filter by statusPembayaran', async () => {
      const res = await request(app)
        .get('/api/v1/transactions?statusPembayaran=LUNAS')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      res.body.data.data.forEach((tx: { statusPembayaran: string }) => {
        expect(tx.statusPembayaran).toBe('LUNAS');
      });
    });

    it('AC-06: Filter by statusTransaksi', async () => {
      const res = await request(app)
        .get('/api/v1/transactions?statusTransaksi=AKTIF')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      res.body.data.data.forEach((tx: { statusTransaksi: string }) => {
        expect(tx.statusTransaksi).toBe('AKTIF');
      });
    });

    it('AC-06: Filter by periode', async () => {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 7); // 7 hari lalu
      const endDate = new Date();

      const res = await request(app)
        .get(
          `/api/v1/transactions?startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`,
        )
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('List tanpa autentikasi ditolak', async () => {
      const res = await request(app).get('/api/v1/transactions');

      expect(res.status).toBe(401);
    });
  });

  describe('GET /transactions/:id - Get Transaction Detail', () => {
    let transactionId: string;

    beforeAll(async () => {
      const res = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          uangDiterima: 10000,
          items: [{ productId: testProductId, jumlah: 1 }],
        });
      transactionId = res.body.data.id;
    });

    it('AC-07: Get detail transaksi dengan items dan payments', async () => {
      const res = await request(app)
        .get(`/api/v1/transactions/${transactionId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(transactionId);
      expect(res.body.data.items).toBeInstanceOf(Array);
      expect(res.body.data.items.length).toBeGreaterThan(0);
      expect(res.body.data.payments).toBeInstanceOf(Array);
      expect(res.body.data.dibuatOleh).toBeDefined();
    });

    it('Transaksi tidak ditemukan return 404', async () => {
      const res = await request(app)
        .get('/api/v1/transactions/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('Get detail tanpa autentikasi ditolak', async () => {
      const res = await request(app).get(`/api/v1/transactions/${transactionId}`);

      expect(res.status).toBe(401);
    });
  });

  describe('POST /transactions/:id/void - Void Transaction', () => {
    it('AC-08: BR-13 - Berhasil void transaksi hari ini', async () => {
      // Create new transaction
      const createRes = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          uangDiterima: 10000,
          items: [{ productId: testProductId, jumlah: 1 }],
        });
      const transactionId = createRes.body.data.id;

      // Get stok before void
      const productBefore = await prisma.product.findUnique({
        where: { id: testProductId },
        select: { stok: true },
      });

      // Void transaction
      const voidRes = await request(app)
        .post(`/api/v1/transactions/${transactionId}/void`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(voidRes.status).toBe(200);
      expect(voidRes.body.success).toBe(true);
      expect(voidRes.body.data.statusTransaksi).toBe('DIBATALKAN');
      expect(voidRes.body.data.dibatalkanPada).toBeDefined();

      // Verify stok kembali
      const productAfter = await prisma.product.findUnique({
        where: { id: testProductId },
        select: { stok: true },
      });
      expect(productAfter!.stok).toBe(productBefore!.stok + 1);
    });

    it('AC-08: Void transaksi yang sudah dibatalkan ditolak', async () => {
      // Create and void transaction
      const createRes = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          uangDiterima: 10000,
          items: [{ productId: testProductId, jumlah: 1 }],
        });
      const transactionId = createRes.body.data.id;

      await request(app)
        .post(`/api/v1/transactions/${transactionId}/void`)
        .set('Authorization', `Bearer ${authToken}`);

      // Try to void again
      const res = await request(app)
        .post(`/api/v1/transactions/${transactionId}/void`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BUSINESS_RULE_VIOLATION');
    });

    it('AC-08: BR-13 - Void transaksi lebih dari 24 jam ditolak 422', async () => {
      const createRes = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          uangDiterima: 10000,
          items: [{ productId: testProductId, jumlah: 1 }],
        });
      const transactionId = createRes.body.data.id;

      // Mundurkan createdAt 25 jam → melewati window 24 jam
      await prisma.transaction.update({
        where: { id: transactionId },
        data: { createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000) },
      });

      const res = await request(app)
        .post(`/api/v1/transactions/${transactionId}/void`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('BUSINESS_RULE_VIOLATION');
      expect(res.body.error.message).toContain('24 jam');

      // Cleanup agar tidak mengganggu assertion riwayat/laporan
      await prisma.detailTransaction.deleteMany({ where: { transactionId } });
      await prisma.transaction.delete({ where: { id: transactionId } });
    });

    it('Transaksi tidak ditemukan return 404', async () => {
      const res = await request(app)
        .post('/api/v1/transactions/00000000-0000-0000-0000-000000000000/void')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(404);
    });

    it('Void tanpa autentikasi ditolak', async () => {
      const createRes = await request(app)
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          uangDiterima: 10000,
          items: [{ productId: testProductId, jumlah: 1 }],
        });

      const res = await request(app).post(
        `/api/v1/transactions/${createRes.body.data.id}/void`,
      );

      expect(res.status).toBe(401);
    });
  });
});
