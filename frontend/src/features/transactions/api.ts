import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/http';
import { usePagedQuery } from '@/lib/usePagedQuery';
import type { PagedResult, Payment, Transaction, TransactionFilters } from './types';

export interface CreateTransactionPayload {
  items: Array<{ productId: string; jumlah: number }>;
  uangDiterima: number;
  namaPembeli?: string;
  noHpPembeli?: string | null;
}

// ─── GET /transactions ────────────────────────────────────────────────────────

export function listTransactionsApi(
  params: TransactionFilters & { page: number; limit?: number },
): Promise<PagedResult<Transaction>> {
  const q = new URLSearchParams();
  if (params.startDate) q.set('startDate', params.startDate);
  if (params.endDate) q.set('endDate', params.endDate);
  if (params.statusPembayaran) q.set('statusPembayaran', params.statusPembayaran);
  if (params.statusTransaksi) q.set('statusTransaksi', params.statusTransaksi);
  q.set('page', String(params.page));
  q.set('limit', String(params.limit ?? 20));
  return apiFetch<PagedResult<Transaction>>(`/transactions?${q.toString()}`);
}

/** Satu halaman transaksi (paginasi bernomor di semua layar + prefetch halaman berikutnya). */
export function useTransactionsPage(
  filters: TransactionFilters,
  page: number,
  options?: { enabled?: boolean },
) {
  return usePagedQuery({
    queryKey: ['transactions', 'paged', filters],
    page,
    fetchPage: (p) => listTransactionsApi({ ...filters, page: p }),
    enabled: options?.enabled ?? true,
  });
}

// ─── GET /transactions/:id ────────────────────────────────────────────────────

export function getTransactionApi(id: string): Promise<Transaction> {
  return apiFetch<Transaction>(`/transactions/${id}`);
}

export function useTransaction(id: string) {
  return useQuery({
    queryKey: ['transactions', id],
    queryFn: () => getTransactionApi(id),
    enabled: !!id,
  });
}

// ─── POST /transactions ───────────────────────────────────────────────────────

export function createTransactionApi(input: CreateTransactionPayload): Promise<Transaction> {
  return apiFetch<Transaction>('/transactions', { method: 'POST', body: JSON.stringify(input) });
}

export function useCreateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createTransactionApi,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboard', 'summary'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      // Transaksi utang baru harus langsung muncul di daftar Utang & jumlah di Beranda.
      qc.invalidateQueries({ queryKey: ['debts'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['consignors'] });
      // Total penjualan, untung, tren, utang & titip jual berubah setelah transaksi dibuat/dibatalkan.
      qc.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

// ─── POST /transactions/:id/void ──────────────────────────────────────────────

export function voidTransactionApi(id: string): Promise<Transaction> {
  return apiFetch<Transaction>(`/transactions/${id}/void`, { method: 'POST' });
}

export function useVoidTransaction(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => voidTransactionApi(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dashboard', 'summary'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['debts'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['consignors'] });
      // Omzet, profit, tren, utang & konsinyasi berubah setelah transaksi dibuat/dibatalkan.
      qc.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

// ─── GET /debts ───────────────────────────────────────────────────────────────

export function listDebtsApi(params: {
  page: number;
  limit?: number;
}): Promise<PagedResult<Transaction>> {
  const q = new URLSearchParams();
  q.set('page', String(params.page));
  q.set('limit', String(params.limit ?? 20));
  return apiFetch<PagedResult<Transaction>>(`/debts?${q.toString()}`);
}

/** Satu halaman utang aktif (paginasi bernomor di semua layar). */
export function useDebtsPage(page: number, limit: number, options?: { enabled?: boolean }) {
  return usePagedQuery({
    queryKey: ['debts', 'paged', limit],
    page,
    fetchPage: (p) => listDebtsApi({ page: p, limit }),
    enabled: options?.enabled ?? true,
  });
}

// ─── GET /debts/:transactionId/payments ───────────────────────────────────────

export function getPaymentHistoryApi(transactionId: string): Promise<Payment[]> {
  return apiFetch<Payment[]>(`/debts/${transactionId}/payments`);
}

export function usePaymentHistory(transactionId: string) {
  return useQuery({
    queryKey: ['debts', transactionId, 'payments'],
    queryFn: () => getPaymentHistoryApi(transactionId),
    enabled: !!transactionId,
  });
}

// ─── POST /debts/:transactionId/payments ──────────────────────────────────────

export function recordPaymentApi(transactionId: string, jumlahBayar: number): Promise<Transaction> {
  return apiFetch<Transaction>(`/debts/${transactionId}/payments`, {
    method: 'POST',
    body: JSON.stringify({ jumlahBayar }),
  });
}

export function useRecordPayment(transactionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (jumlahBayar: number) => recordPaymentApi(transactionId, jumlahBayar),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['debts'] });
      // Seluruh cache transaksi: detail Riwayat + daftar yang difilter Lunas/Utang ikut berubah.
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['dashboard', 'summary'] });
      qc.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export type { RecordPaymentInput } from './schemas';
export type { CreateTransactionInput } from './schemas';
