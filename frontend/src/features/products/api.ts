import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/http';
import { usePagedQuery } from '@/lib/usePagedQuery';
import { daftarKategori, type OpsiKategori } from './kategori';
import type {
  ConsignorOption,
  Product,
  ProductFilters,
  ProductListResult,
  ProductPayload,
  ProductStatus,
  TipeFilter,
  UpdateProductPayload,
} from './types';

// ─── GET /products ────────────────────────────────────────────────────────────

export function listProductsApi(
  params: ProductFilters & { page: number; limit?: number },
): Promise<ProductListResult> {
  const q = new URLSearchParams();
  if (params.search) q.set('search', params.search);
  if (params.status && params.status !== 'SEMUA') q.set('status', params.status);
  if (params.tipe && params.tipe !== 'SEMUA') q.set('tipe', params.tipe);
  if (params.kategori) q.set('kategori', params.kategori);
  if (params.consignorId) q.set('consignorId', params.consignorId);
  if (params.stok) q.set('stok', params.stok);
  q.set('page', String(params.page));
  q.set('limit', String(params.limit ?? 20));
  const qs = q.toString();
  return apiFetch<ProductListResult>(`/products${qs ? `?${qs}` : ''}`);
}

/**
 * Satu halaman produk (paginasi bernomor di semua ukuran layar; halaman berikutnya di-prefetch).
 * Query key konvensi §5.5: `['products', 'paged', filters, page]`.
 */
export function useProductsPage(
  filters: ProductFilters,
  page: number,
  options?: { enabled?: boolean },
) {
  return usePagedQuery({
    queryKey: ['products', 'paged', filters],
    page,
    fetchPage: (p) => listProductsApi({ ...filters, page: p }),
    enabled: options?.enabled ?? true,
  });
}

/**
 * Daftar kategori dasar tanpa terpengaruh oleh filter kategori aktif.
 * Mengambil sampel produk berdasarkan status & tipe agar filter kategori tetap lengkap saat dipilih.
 */
export function useProductCategories(params?: { status?: ProductStatus; tipe?: TipeFilter }) {
  return useQuery<OpsiKategori[]>({
    queryKey: ['product-categories', params?.status ?? 'SEMUA', params?.tipe ?? 'SEMUA'],
    queryFn: async () => {
      const res = await listProductsApi({
        page: 1,
        limit: 100,
        ...(params?.status ? { status: params.status } : {}),
        ...(params?.tipe ? { tipe: params.tipe } : {}),
      });
      return daftarKategori(res.data.map((p) => p.kategori));
    },
    staleTime: 5 * 60 * 1000,
  });
}

// ─── GET /products/:id ────────────────────────────────────────────────────────

export function getProductApi(id: string): Promise<Product> {
  return apiFetch<Product>(`/products/${id}`);
}

export function useProduct(id: string) {
  return useQuery({ queryKey: ['products', id], queryFn: () => getProductApi(id), enabled: !!id });
}

// ─── POST /products ───────────────────────────────────────────────────────────

export function createProductApi(input: ProductPayload): Promise<Product> {
  return apiFetch<Product>('/products', { method: 'POST', body: JSON.stringify(input) });
}

/**
 * Tanpa invalidasi otomatis: form produk masih mengunggah/menghapus foto dan mengubah
 * status setelah simpan. Form memanggil `invalidateProductQueries` setelah SEMUA langkah
 * selesai, supaya cache tidak dimuat ulang dengan data tanpa foto baru.
 */
export function useCreateProduct() {
  return useMutation({ mutationFn: createProductApi });
}

/** Muat ulang semua data turunan produk: daftar, detail, halaman, kategori, stok menipis. */
export function invalidateProductQueries(qc: QueryClient) {
  return Promise.all([
    // Prefix ['products'] mencakup ['products', id] dan ['products', 'paged', …].
    qc.invalidateQueries({ queryKey: ['products'] }),
    qc.invalidateQueries({ queryKey: ['product-categories'] }),
    qc.invalidateQueries({ queryKey: ['dashboard', 'summary'] }),
  ]);
}

// ─── PUT /products/:id ────────────────────────────────────────────────────────

export function updateProductApi(id: string, input: UpdateProductPayload): Promise<Product> {
  return apiFetch<Product>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(input) });
}

/** Lihat `useCreateProduct`: invalidasi dilakukan form setelah foto & status selesai. */
export function useUpdateProduct(id: string) {
  return useMutation({ mutationFn: (input: UpdateProductPayload) => updateProductApi(id, input) });
}

// ─── DELETE /products/:id ─────────────────────────────────────────────────────

export function deleteProductApi(id: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/products/${id}`, { method: 'DELETE' });
}

export function useDeleteProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteProductApi,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });
}

// ─── PATCH /products/:id/status ───────────────────────────────────────────────

export function updateStatusApi(id: string, status: Product['status']): Promise<Product> {
  return apiFetch<Product>(`/products/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function useUpdateStatus(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (status: Product['status']) => updateStatusApi(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products', id] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['products', 'low-stock'] });
    },
  });
}

// ─── PATCH /products/:id/stock-threshold ──────────────────────────────────────

export function updateStockThresholdApi(id: string, stokMinimum: number): Promise<Product> {
  return apiFetch<Product>(`/products/${id}/stock-threshold`, {
    method: 'PATCH',
    body: JSON.stringify({ stokMinimum }),
  });
}

export function useUpdateStockThreshold(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (stokMinimum: number) => updateStockThresholdApi(id, stokMinimum),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products', id] });
      qc.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

// ─── PATCH /products/:id/stock-adjustment ─────────────────────────────────────

export function adjustStockApi(
  id: string,
  input: { delta: number; alasan: string },
): Promise<Product> {
  return apiFetch<Product>(`/products/${id}/stock-adjustment`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function useAdjustStock(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { delta: number; alasan: string }) => adjustStockApi(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products', id] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['products', 'low-stock'] });
    },
  });
}

// ─── Foto: POST / DELETE /products/:id/photo ──────────────────────────────────

export function uploadPhotoApi(
  id: string,
  file: File,
): Promise<{ fotoUrl: string; fotoKey: string }> {
  const form = new FormData();
  form.append('photo', file);
  return apiFetch<{ fotoUrl: string; fotoKey: string }>(`/products/${id}/photo`, {
    method: 'POST',
    body: form,
  });
}

export function deletePhotoApi(id: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/products/${id}/photo`, { method: 'DELETE' });
}

// ─── GET /consignors (opsi penitip aktif utk form titipan) ────────────────────

export function listActiveConsignorsApi(): Promise<ConsignorOption[]> {
  return apiFetch<{ data: ConsignorOption[] }>('/consignors?status=AKTIF&limit=100').then(
    (r) => r.data,
  );
}

export function useActiveConsignors() {
  return useQuery({
    queryKey: ['consignors', { status: 'AKTIF', limit: 100 }],
    queryFn: listActiveConsignorsApi,
  });
}
