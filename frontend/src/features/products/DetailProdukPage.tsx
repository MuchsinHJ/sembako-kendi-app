import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpDown,
  Check,
  Info,
  Package,
  PackageMinus,
  PackagePlus,
  Pencil,
  PowerOff,
  Trash2,
} from 'lucide-react';
import { useDeleteProduct, useProduct, useUpdateStatus } from './api';
import { ProductFormModal } from './components/ProductFormModal';
import { StockAdjustModal } from './components/StockAdjustModal';
import { MovementModal } from './components/MovementModal';
import { ConfirmDialog, DialogChip } from '@/components/ConfirmDialog';
import { Button } from '@/components/Button';
import { Badge } from '@/components/Badge';
import { Card } from '@/components/Card';
import { ScreenHeader } from '@/components/ScreenHeader';
import { formatRupiah } from '@/lib/money';
import { ApiError } from '@/lib/http';
import { cn } from '@/lib/cn';
import { labelKategoriTipe } from './kategori';
import { MQ } from '@/lib/breakpoints';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { MovementHistory } from '@/features/consignors/components/MovementHistory';

/** Baris rincian (pen Rincian …): label 12.5 muted · nilai 13/600 primary. */
function RincianRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[12.5px] text-muted">{label}</span>
      <span className="text-[13px] font-semibold tabular-nums text-primary">{value}</span>
    </div>
  );
}

/**
 * Layar Detail Produk (pen Y9XcL / joT9S titipan / iqL2W nonaktif / bCJpv berhasil).
 * Body gap 8: foto 140 (titipan 78) · identitas · kartu harga jual · kartu rincian · aksi pill.
 */
export function DetailProdukPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data: product, isLoading, isError, refetch } = useProduct(id);
  const isMd = useMediaQuery(MQ.md);

  const [editOpen, setEditOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [nonaktifOpen, setNonaktifOpen] = useState(false);
  const [hapusOpen, setHapusOpen] = useState(false);
  const [hasTransaction, setHasTransaction] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [movement, setMovement] = useState<'TERIMA' | 'RETUR' | null>(null);
  const [berhasilNonaktif, setBerhasilNonaktif] = useState(false);

  const updateStatus = useUpdateStatus(id);
  const deleteProduct = useDeleteProduct();

  if (isLoading) {
    return (
      <div className="flex animate-pulse flex-col gap-2" aria-busy="true">
        <div className="h-11 w-1/2 rounded-full bg-muted-soft" />
        <div className="h-[140px] rounded-[16px] bg-muted-soft" />
        <div className="h-7 w-2/3 rounded bg-muted-soft" />
        <div className="h-[84px] rounded-[16px] bg-muted-soft" />
        <div className="h-[120px] rounded-[16px] bg-muted-soft" />
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="flex flex-col gap-3">
        <ScreenHeader onBack={() => navigate('/produk')} title="Detail Produk" />
        <Card variant="warning" className="items-start">
          <p className="text-sm font-semibold text-warning">Gagal memuat produk.</p>
          <Button variant="secondary" className="mt-1 h-10 px-4 text-xs" onClick={() => refetch()}>
            Coba lagi
          </Button>
        </Card>
      </div>
    );
  }

  const p = product;
  const isTitipan = p.tipe === 'TITIPAN';
  const nonaktif = p.status === 'NONAKTIF';

  function deactivate() {
    setHasTransaction(false);
    setHapusOpen(false);
    setActionMsg(null);
    updateStatus.mutate('NONAKTIF', {
      onSuccess: () => {
        setNonaktifOpen(false);
        setBerhasilNonaktif(true);
      },
      onError: (err: unknown) => {
        setNonaktifOpen(false);
        setActionMsg(
          err instanceof ApiError ? err.message : 'Gagal menghentikan penjualan produk.',
        );
      },
    });
  }

  function hapus() {
    setHapusOpen(false);
    deleteProduct.mutate(id, {
      onSuccess: () => navigate('/produk'),
      onError: (err: unknown) => {
        if (err instanceof ApiError && err.code === 'PRODUCT_HAS_TRANSACTION')
          setHasTransaction(true);
        else setActionMsg(err instanceof ApiError ? err.message : 'Gagal menghapus produk.');
      },
    });
  }

  const overlays = (
    <>
      {/* Key stabil: refetch (updatedAt berubah) tidak boleh me-remount modal yang terbuka. */}
      <ProductFormModal key={p.id} open={editOpen} onClose={() => setEditOpen(false)} initial={p} />
      <StockAdjustModal open={adjustOpen} onClose={() => setAdjustOpen(false)} product={p} />
      {isTitipan && p.consignor && (
        <MovementModal
          key={movement ?? 'none'}
          open={movement !== null}
          tipe={movement ?? 'TERIMA'}
          product={p}
          consignorNama={p.consignor.nama}
          onClose={() => {
            setMovement(null);
            refetch();
          }}
        />
      )}

      {/* Dialog Konfirmasi Berhenti Jual (pen kHwod) */}
      <ConfirmDialog
        open={nonaktifOpen}
        onClose={() => setNonaktifOpen(false)}
        title="Berhenti jual produk ini?"
        chip={<DialogChip>{p.nama}</DialogChip>}
        description={
          <>
            Produk tidak bisa dipilih lagi saat mencatat transaksi. Riwayat dan laporan lama tetap
            tersimpan.
            {isTitipan && ' Barang titipan hanya bisa berhenti dijual saat stoknya 0.'}
          </>
        }
        actions={
          <>
            <Button variant="secondary" className="w-full" onClick={() => setNonaktifOpen(false)}>
              Batal
            </Button>
            <Button
              variant="danger"
              className="w-full"
              onClick={deactivate}
              disabled={updateStatus.isPending}
            >
              <PowerOff className="size-4" aria-hidden="true" />
              {updateStatus.isPending ? 'Menyimpan…' : 'Berhenti Jual'}
            </Button>
          </>
        }
      />

      <ConfirmDialog
        open={hapusOpen}
        onClose={() => setHapusOpen(false)}
        title="Hapus produk ini?"
        chip={<DialogChip>{p.nama}</DialogChip>}
        description="Produk akan dihapus selamanya. Ini hanya bisa untuk produk yang belum pernah dipakai dalam transaksi."
        actions={
          <>
            <Button variant="secondary" className="w-full" onClick={() => setHapusOpen(false)}>
              Batal
            </Button>
            <Button
              variant="danger"
              className="w-full"
              onClick={hapus}
              disabled={deleteProduct.isPending}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              {deleteProduct.isPending ? 'Menghapus…' : 'Hapus Produk'}
            </Button>
          </>
        }
      />

      {/* 422 PRODUCT_HAS_TRANSACTION (BR-12/BR-26) → tawarkan Nonaktifkan */}
      <ConfirmDialog
        open={hasTransaction}
        onClose={() => setHasTransaction(false)}
        title="Produk tidak dapat dihapus"
        description="Produk ini sudah pernah dipakai dalam transaksi, jadi tidak bisa dihapus. Pilih Berhenti Jual agar produk tidak muncul lagi saat mencatat transaksi."
        actions={
          <>
            <Button variant="secondary" className="w-full" onClick={() => setHasTransaction(false)}>
              Tutup
            </Button>
            {!nonaktif && (
              <Button
                variant="danger"
                className="w-full"
                onClick={deactivate}
                disabled={updateStatus.isPending}
              >
                <PowerOff className="size-4" aria-hidden="true" />
                Berhenti Jual
              </Button>
            )}
          </>
        }
      />
    </>
  );

  /* Subflow / Produk Berhasil Dinonaktifkan (pen bCJpv): ikon 72, judul 20/700, chip nama, catatan, CTA */
  if (berhasilNonaktif) {
    return (
      <div className="flex min-h-[calc(100dvh-128px-env(safe-area-inset-bottom))] flex-col items-center justify-center gap-4 text-center md:min-h-[60dvh]">
        <div className="flex size-[72px] items-center justify-center rounded-full bg-success-soft">
          <Check className="size-[34px] text-primary" aria-hidden="true" />
        </div>
        <div role="status" className="flex w-full flex-col items-center gap-2">
          <h1 className="text-xl font-bold text-primary">Produk berhenti dijual</h1>
          <DialogChip>{p.nama}</DialogChip>
          <p className="text-[12.5px] text-muted">
            Produk kini berstatus Tidak dijual dan tidak bisa dipilih saat mencatat transaksi.
          </p>
        </div>
        <div className="flex w-full items-start gap-2 rounded-[12px] border border-line-soft bg-surface px-3 py-2.5 text-left">
          <Info className="mt-px size-4 shrink-0 text-primary-soft" aria-hidden="true" />
          <p className="text-xs text-muted">
            Riwayat transaksi dan catatan terkait produk ini tetap tersimpan.
          </p>
        </div>
        <Button className="w-full md:max-w-sm" onClick={() => navigate('/produk')}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Kembali ke Katalog Produk
        </Button>
      </div>
    );
  }

  /*
   * md+ (canvas fVXIu / saaqI, ditingkatkan): kolom kiri foto + identitas, kolom kanan
   * kartu angka sebaris (harga, modal, margin, stok) · aksi berkelompok · riwayat pergerakan
   * titipan (pen hNO05 diadopsi sebagai panel). Tombol Edit di header.
   */
  if (isMd) {
    const margin = Number(p.hargaJual) - Number(p.hargaModal);
    const menipis = p.stok <= p.stokMinimum;
    return (
      <div className="flex flex-col gap-4">
        <ScreenHeader
          onBack={() => navigate('/produk')}
          eyebrow="DETAIL PRODUK"
          title={p.nama}
          subtitle={isTitipan ? labelKategoriTipe(p) : p.kategori}
          action={
            <Button className="h-11 shrink-0 ps-4 pe-5" onClick={() => setEditOpen(true)}>
              <Pencil className="size-4" aria-hidden="true" />
              Edit Produk
            </Button>
          }
        />
        <div className="grid items-start gap-5 md:grid-cols-[260px_minmax(0,1fr)] lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="flex flex-col gap-3">
            <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-[20px] bg-surface-muted">
              {p.fotoUrl ? (
                <img
                  src={p.fotoUrl}
                  alt={`Foto ${p.nama}`}
                  className={cn(
                    'size-full object-cover outline outline-1 -outline-offset-1 outline-black/10',
                    nonaktif && 'opacity-60',
                  )}
                />
              ) : (
                <Package
                  className={cn('size-16', nonaktif ? 'text-muted' : 'text-primary-soft')}
                  aria-hidden="true"
                />
              )}
            </div>
            <div className="flex flex-col gap-2.5 rounded-[16px] border border-line-soft bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] text-muted">Status</span>
                <Badge
                  variant={nonaktif ? 'netral' : 'lunas'}
                  label={nonaktif ? 'Tidak dijual' : 'Dijual'}
                />
              </div>
              <div className="h-px bg-line-soft" />
              <RincianRow label="Kategori" value={p.kategori} />
              <div className="h-px bg-line-soft" />
              <RincianRow label="Tipe" value={isTitipan ? 'Titipan' : 'Barang toko'} />
              {isTitipan && p.consignor && (
                <>
                  <div className="h-px bg-line-soft" />
                  <RincianRow
                    label="Penitip"
                    value={
                      <Link
                        to={`/penitip/${p.consignor.id}`}
                        className="text-primary-soft hover:underline"
                      >
                        {p.consignor.nama}
                      </Link>
                    }
                  />
                </>
              )}
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              {(
                [
                  ['Harga jual', formatRupiah(p.hargaJual), 'Per unit', 'dark'],
                  [
                    isTitipan ? 'Harga dari penitip' : 'Harga beli',
                    formatRupiah(p.hargaModal),
                    isTitipan ? 'Dibayar ke penitip' : 'Per unit',
                    'surface',
                  ],
                  [
                    'Untung per barang',
                    formatRupiah(margin),
                    Number(p.hargaJual) > 0
                      ? `Persentase untung ${Math.round((margin / Number(p.hargaJual)) * 100)}%`
                      : '–',
                    'surface',
                  ],
                  [
                    'Stok saat ini',
                    String(p.stok),
                    `Batas menipis ${p.stokMinimum}`,
                    menipis && !nonaktif ? 'warning' : 'surface',
                  ],
                ] as const
              ).map(([label, value, hint, tone]) => (
                <div
                  key={label}
                  className={cn(
                    'flex min-w-0 flex-col gap-1 rounded-[18px] p-4',
                    tone === 'dark' && (nonaktif ? 'bg-muted-soft' : 'bg-primary'),
                    tone === 'warning' && 'bg-warning-soft',
                    tone === 'surface' && 'border border-line-soft bg-surface',
                  )}
                >
                  <span
                    className={cn(
                      'text-[12.5px] font-medium',
                      tone === 'dark' && !nonaktif
                        ? 'text-accent-soft'
                        : tone === 'warning'
                          ? 'text-warning'
                          : 'text-muted',
                    )}
                  >
                    {label}
                  </span>
                  <span
                    className={cn(
                      'truncate text-[24px] font-bold leading-tight tabular-nums',
                      tone === 'dark' && !nonaktif
                        ? 'text-bg'
                        : nonaktif
                          ? 'text-muted'
                          : 'text-primary',
                    )}
                  >
                    {value}
                  </span>
                  <span
                    className={cn(
                      'truncate text-xs',
                      tone === 'dark' && !nonaktif ? 'text-accent-soft' : 'text-muted',
                    )}
                  >
                    {hint}
                  </span>
                </div>
              ))}
            </div>

            {actionMsg && (
              <p
                role="status"
                className="rounded-[12px] bg-warning-soft px-3 py-2.5 text-[12.5px] font-medium text-warning"
              >
                {actionMsg}
              </p>
            )}

            <section
              aria-label="Kelola produk"
              className="flex flex-col gap-3 rounded-[20px] border border-line-soft bg-surface p-4"
            >
              <h2 className="text-[15px] font-bold text-primary">Kelola stok &amp; status</h2>
              {nonaktif ? (
                <div className="flex items-start gap-2 rounded-[12px] bg-surface-muted px-3 py-2.5">
                  <Info className="mt-px size-4 shrink-0 text-muted" aria-hidden="true" />
                  <p className="text-[12.5px] text-muted">
                    Produk ini tidak dijual. Buka Edit Produk lalu pilih status Dijual untuk
                    menjualnya lagi.
                  </p>
                </div>
              ) : (
                <div className="grid gap-2.5 lg:grid-cols-2">
                  <Button
                    variant="secondary"
                    className="w-full"
                    onClick={() => setAdjustOpen(true)}
                  >
                    <ArrowUpDown className="size-4" aria-hidden="true" />
                    Ubah Jumlah Stok
                  </Button>
                  {isTitipan && (
                    <>
                      <Button
                        variant="secondary"
                        className="w-full"
                        onClick={() => setMovement('TERIMA')}
                      >
                        <PackagePlus className="size-4" aria-hidden="true" />
                        Terima Barang Titipan
                      </Button>
                      <Button
                        variant="secondary"
                        className="w-full"
                        onClick={() => setMovement('RETUR')}
                      >
                        <PackageMinus className="size-4" aria-hidden="true" />
                        Kembalikan ke Penitip
                      </Button>
                    </>
                  )}
                  <Button
                    variant="destructive"
                    className="w-full"
                    onClick={() => setNonaktifOpen(true)}
                  >
                    <PowerOff className="size-4" aria-hidden="true" />
                    Berhenti Jual
                  </Button>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-2">
                <p className="text-xs text-muted">
                  Hapus hanya bisa untuk produk yang belum pernah dipakai di transaksi.
                </p>
                <button
                  type="button"
                  onClick={() => setHapusOpen(true)}
                  className="press-scale inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-danger transition-colors duration-150 ease-out hover:bg-danger/10"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Hapus Produk
                </button>
              </div>
            </section>

            {isTitipan && <MovementHistory scope={{ productId: p.id }} />}
          </div>
        </div>
        {overlays}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <ScreenHeader onBack={() => navigate('/produk')} title="Detail Produk" subtitle={p.nama} />

      <div className="flex flex-col gap-2 md:flex-row md:items-start md:gap-[18px]">
        {/* Foto Produk (pen): surface-muted r16, 140px (titipan 78px tanpa foto) */}
        <div className="w-full md:w-1/2">
          {p.fotoUrl ? (
            <img
              src={p.fotoUrl}
              alt={`Foto ${p.nama}`}
              className={cn(
                'h-[140px] w-full rounded-[16px] bg-surface-muted object-cover outline outline-1 -outline-offset-1 outline-black/10 md:aspect-square md:h-auto',
                nonaktif && 'opacity-60',
              )}
            />
          ) : (
            <div
              className={cn(
                'flex w-full items-center justify-center rounded-[16px] bg-surface-muted md:aspect-square md:h-auto',
                isTitipan && !nonaktif ? 'h-[78px]' : 'h-[140px]',
              )}
            >
              <Package
                className={cn('size-12 md:size-16', nonaktif ? 'text-muted' : 'text-primary-soft')}
                aria-hidden="true"
              />
            </div>
          )}
        </div>

        <div className={cn('flex min-w-0 flex-1 flex-col', nonaktif ? 'gap-3' : 'gap-2')}>
          {/* Blok Identitas (pen gap 6): nama 22/700 · kategori 12 muted + badge */}
          <div className="flex flex-col gap-1.5">
            <h2
              className={cn(
                'text-[22px] font-bold leading-tight',
                nonaktif ? 'text-muted' : 'text-primary',
              )}
            >
              {p.nama}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted">
                {isTitipan ? labelKategoriTipe(p) : p.kategori}
              </span>
              <Badge
                variant={nonaktif ? 'netral' : 'lunas'}
                label={nonaktif ? 'Tidak dijual' : 'Dijual'}
              />
            </div>
          </div>

          {/* Kartu Harga Jual (pen): p16 gap2 r16 stroke line-soft */}
          <div className="flex flex-col gap-0.5 rounded-[16px] border border-line-soft bg-surface p-4">
            <span className="text-xs text-muted">Harga jual</span>
            <span
              className={cn(
                'text-[28px] font-bold leading-tight tabular-nums',
                nonaktif ? 'text-muted' : 'text-primary',
              )}
            >
              {formatRupiah(p.hargaJual)}
            </span>
          </div>

          {/* Kartu Rincian Produk (pen): p16 gap10 + pemisah line-soft */}
          <div className="flex flex-col gap-2.5 rounded-[16px] border border-line-soft bg-surface p-4">
            <RincianRow
              label={isTitipan ? 'Harga dari penitip' : 'Harga beli'}
              value={formatRupiah(p.hargaModal)}
            />
            <div className="h-px bg-line-soft" />
            <RincianRow label="Stok saat ini" value={p.stok} />
            <div className="h-px bg-line-soft" />
            <RincianRow label="Batas stok menipis" value={p.stokMinimum} />
          </div>

          {actionMsg && (
            <p
              role="status"
              className="rounded-[12px] bg-warning-soft px-3 py-2.5 text-xs font-medium text-warning"
            >
              {actionMsg}
            </p>
          )}

          <div className="flex flex-col gap-2">
            <Button
              className={cn('w-full', isTitipan && !nonaktif && 'h-11')}
              onClick={() => setEditOpen(true)}
            >
              <Pencil className="size-4" aria-hidden="true" />
              Edit Produk
            </Button>

            {nonaktif ? (
              /* Catatan Produk Nonaktif (pen): surface-muted r12 p[10,12] gap 8 */
              <div className="flex items-start gap-2 rounded-[12px] bg-surface-muted px-3 py-2.5">
                <Info className="mt-px size-4 shrink-0 text-muted" aria-hidden="true" />
                <p className="text-xs text-muted">
                  Produk ini tidak dijual. Buka Edit Produk lalu pilih status Dijual untuk
                  menjualnya lagi.
                </p>
              </div>
            ) : (
              <>
                <Button
                  variant="secondary"
                  className={cn('w-full', isTitipan && 'h-11')}
                  onClick={() => setAdjustOpen(true)}
                >
                  <ArrowUpDown className="size-4" aria-hidden="true" />
                  Ubah Jumlah Stok
                </Button>
                {isTitipan && (
                  <div className="flex flex-col gap-2">
                    <Button
                      variant="secondary"
                      className="px-3 text-[13px]"
                      onClick={() => setMovement('TERIMA')}
                    >
                      <PackagePlus className="size-4" aria-hidden="true" />
                      Terima Barang Titipan
                    </Button>
                    <Button
                      variant="secondary"
                      className="px-3 text-[13px]"
                      onClick={() => setMovement('RETUR')}
                    >
                      <PackageMinus className="size-4" aria-hidden="true" />
                      Kembalikan ke Penitip
                    </Button>
                  </div>
                )}
                <Button
                  variant="destructive"
                  className={cn('w-full', isTitipan && 'h-11')}
                  onClick={() => setNonaktifOpen(true)}
                >
                  <PowerOff className="size-4" aria-hidden="true" />
                  Berhenti Jual
                </Button>
              </>
            )}

            {/* Tambahan di luar canvas: hapus permanen hanya untuk produk tanpa transaksi (BR-12). */}
            <button
              type="button"
              onClick={() => setHapusOpen(true)}
              className="press-scale mx-auto inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-danger transition-colors duration-150 ease-out hover:bg-danger/10"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              Hapus Produk
            </button>
          </div>
        </div>
      </div>

      {overlays}
    </div>
  );
}
