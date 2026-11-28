import { useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Ban,
  CalendarDays,
  CalendarX,
  ChevronDown,
  ChevronRight,
  Info,
  ReceiptText,
} from 'lucide-react';
import { useTransaction, useTransactionsPage, useVoidTransaction } from '../api';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { usePageSize } from '@/lib/usePageSize';
import {
  KodeTransaksi,
  NominalTransaksi,
  StatusBadge,
} from './TransactionStatus';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DateRangeSheet } from '@/components/DateRangeSheet';
import { InlineError } from '@/components/SheetParts';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SegmentedFilter } from '@/components/SegmentedFilter';
import { formatRupiah } from '@/lib/money';
import { cn } from '@/lib/cn';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { MQ } from '@/lib/breakpoints';
import { Pagination } from '@/components/Pagination';
import {
  formatTanggalLengkap,
  formatTanggalPendek,
  formatWaktuRelatif,
  hitungSisaVoid,
  isoToInputValue,
  KELAS_KARTU_BATAL,
  kodeTransaksi,
  ringkasanProdukTransaksi,
} from '../utils';
import type { Transaction, TransactionFilters } from '../types';

const STATUS_OPTIONS = [
  { value: 'SEMUA', label: 'Semua' },
  { value: 'LUNAS', label: 'Lunas' },
  { value: 'UTANG', label: 'Utang' },
  { value: 'DIBATALKAN', label: 'Dibatalkan' },
] as const;

type StatusFilter = (typeof STATUS_OPTIONS)[number]['value'];

/** Lunas/Utang hanya transaksi aktif; Dibatalkan memakai `statusTransaksi`. */
function statusToFilters(status: StatusFilter): TransactionFilters {
  if (status === 'DIBATALKAN') return { statusTransaksi: 'DIBATALKAN' };
  if (status === 'SEMUA') return {};
  return { statusPembayaran: status, statusTransaksi: 'AKTIF' };
}

/** 30 hari terakhir dengan batas hari penuh, agar transaksi baru hari ini tetap masuk. */
function rentangDefault() {
  const now = new Date();
  const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30, 0, 0, 0, 0);
  const endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  return { startDate: startDate.toISOString(), endDate: endDate.toISOString() };
}

function ringkasJumlah(t: Transaction): string {
  return `${t.items.length} produk · ${t.items.reduce((s, i) => s + i.jumlah, 0)} item`;
}

/* ─── Dialog Konfirmasi Pembatalan (pen BkFbJ) ─────────────────────────────── */

function VoidDialog({ t, onClose }: { t: Transaction; onClose: () => void }) {
  const voidMut = useVoidTransaction(t.id);
  const [error, setError] = useState<string | null>(null);
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title="Batalkan transaksi ini?"
      chip={
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3 py-[5px] text-[12.5px]">
          <span className="font-bold text-primary">{kodeTransaksi(t)}</span>
          <span className="font-semibold text-muted">{formatRupiah(t.total)}</span>
        </span>
      }
      description={`Stok ${t.items.length} produk di transaksi ini otomatis dikembalikan.`}
      note="Transaksi tetap ada di riwayat dengan status Dibatalkan, dan tidak dihitung dalam total penjualan maupun untung."
      actions={
        <>
          <Button variant="secondary" className="w-full" onClick={onClose}>
            Batal
          </Button>
          <Button
            variant="danger"
            className="w-full"
            disabled={voidMut.isPending}
            onClick={() =>
              voidMut.mutate(undefined, {
                onSuccess: onClose,
                onError: (err) =>
                  setError(err instanceof Error ? err.message : 'Gagal membatalkan transaksi.'),
              })
            }
          >
            <Ban className="size-4" aria-hidden="true" />
            {voidMut.isPending ? 'Membatalkan…' : 'Ya, Batalkan'}
          </Button>
        </>
      }
    >
      {error && <InlineError className="w-full">{error}</InlineError>}
    </ConfirmDialog>
  );
}

/* ─── Detail Transaksi (pen Q8YY2 / Z6FKk / imcH5 / k4IRS) ─────────────────── */

function DetailCard({
  title,
  children,
  className,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-[16px] border border-line-soft bg-surface p-4',
        className,
      )}
    >
      {title && <h3 className="text-[13px] font-semibold text-primary">{title}</h3>}
      {children}
    </div>
  );
}

function DetailRow({
  label,
  value,
  labelClass,
  valueClass,
}: {
  label: string;
  value: ReactNode;
  labelClass?: string;
  valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className={cn('text-[12.5px] text-muted', labelClass)}>{label}</span>
      <span className={cn('text-sm font-semibold tabular-nums text-primary', valueClass)}>
        {value}
      </span>
    </div>
  );
}

function CatatanAbu({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-[12px] bg-surface-muted px-3 py-2.5">
      <Info className="mt-px size-[15px] shrink-0 text-muted" aria-hidden="true" />
      <p className="text-[11.5px] leading-normal text-muted">{children}</p>
    </div>
  );
}

function formatTanggalJam(iso: string): string {
  const d = new Date(iso);
  const tgl = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
  return `${tgl}, ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
}

function TransactionDetail({
  t,
  onVoid,
  split = false,
  hideIdentity = false,
}: {
  t: Transaction;
  onVoid: (t: Transaction) => void;
  /** Panel lg+: identitas (kode, tanggal, status) sudah di header panel. */
  hideIdentity?: boolean;
  /** Ruang lebar: dua kolom (identitas + item | pembayaran + pembeli + aksi). */
  split?: boolean;
}) {
  const dibatalkan = t.statusTransaksi === 'DIBATALKAN';
  const bisaVoid = !dibatalkan && hitungSisaVoid(t.createdAt);
  const utang = t.statusPembayaran === 'UTANG';
  const adaCicilan = !dibatalkan && (t.payments?.length ?? 0) > 0;
  const totalCicilan = (t.payments ?? []).reduce((s, p) => s + Number(p.jumlahBayar), 0);

  const banner = dibatalkan && (
    <div
      role="note"
      className={cn(
        'flex items-start gap-2.5 rounded-[14px] border px-3.5 py-3',
              split && 'col-span-2',
      )}
    >
      <Ban className="mt-0.5 size-4 shrink-0 text-muted" strokeWidth={2.5} aria-hidden="true" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-[13px] font-bold text-primary">
          Transaksi dibatalkan
          {t.dibatalkanPada ? ` pada ${formatTanggalJam(t.dibatalkanPada)}` : ''}
        </p>
        <p className="text-xs leading-normal text-muted">
          Stok sudah dikembalikan. Transaksi ini tidak dihitung dalam total penjualan maupun untung.
        </p>
      </div>
    </div>
  );

  return (
    <div className={split ? 'grid grid-cols-2 items-start gap-3' : 'flex flex-col gap-3'}>
      {banner}
      <div className="flex min-w-0 flex-col gap-3">
        {!hideIdentity && (
          <>
            {/* Kartu Identitas */}
            <DetailCard>
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex min-w-0 flex-col gap-[3px]">
                  <p className="truncate text-[13px] font-bold text-primary">{kodeTransaksi(t)}</p>
                  <p className="text-xs text-muted">{formatTanggalLengkap(t.tanggal)}</p>
                </div>
                <StatusBadge t={t} />
              </div>
            </DetailCard>
          </>
        )}

        {/* Kartu Item Transaksi */}
        <DetailCard title="Item transaksi">
          {t.items.map((i, idx) => (
            <div key={i.id || i.productId} className="flex flex-col gap-2">
              {idx > 0 && <div className="h-px bg-line-soft" />}
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="truncate text-sm font-semibold text-primary">
                    {i.namaProdukSnapshot}
                  </p>
                  <p className="text-xs tabular-nums text-muted">
                    {i.jumlah} × {formatRupiah(i.hargaJualSnapshot)}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-bold tabular-nums text-primary">
                  {formatRupiah(i.subtotal)}
                </span>
              </div>
            </div>
          ))}
        </DetailCard>
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        {/* Kartu Pembayaran */}
        <DetailCard title="Pembayaran">
          <DetailRow
            label="Total transaksi"
            value={<NominalTransaksi t={t}>{formatRupiah(t.total)}</NominalTransaksi>}
            valueClass="text-[15px] font-bold"
          />
          <DetailRow label="Uang diterima saat belanja" value={formatRupiah(t.uangDiterima ?? 0)} />
          {adaCicilan && (
            <DetailRow label="Dibayar lewat cicilan" value={formatRupiah(totalCicilan)} />
          )}
          <div className="h-px bg-line-soft" />
          {dibatalkan ? (
            <>
              <DetailRow
                label="Status transaksi"
                value="Dibatalkan"
                labelClass="font-semibold"
                valueClass="text-base font-bold text-muted"
              />
              <DetailRow label="Status pembayaran" value={utang ? 'Utang' : 'Lunas'} />
            </>
          ) : utang ? (
            <DetailRow
              label="Sisa utang"
              value={formatRupiah(t.sisaSaldoUtang ?? 0)}
              labelClass="font-semibold text-danger"
              valueClass="text-base font-bold text-danger"
            />
          ) : adaCicilan ? (
            /* Utang yang sudah dilunasi lewat cicilan: tidak ada kembalian, tampilkan sisa 0. */
            <DetailRow
              label="Sisa utang"
              value={formatRupiah(t.sisaSaldoUtang ?? 0)}
              labelClass="font-semibold text-primary-soft"
              valueClass="text-base font-bold text-primary-soft"
            />
          ) : (
            <DetailRow
              label="Kembalian"
              value={formatRupiah(t.kembalian ?? 0)}
              labelClass="font-semibold text-primary-soft"
              valueClass="text-base font-bold text-primary-soft"
            />
          )}
        </DetailCard>

        {/* Kartu Riwayat Cicilan: tiap pembayaran utang, urut dari yang pertama. */}
        {adaCicilan && (
          <section aria-label="Riwayat cicilan">
            <DetailCard title="Riwayat cicilan">
              <p className="text-xs text-muted">
                {utang
                  ? 'Pembayaran yang sudah dicatat. Sisanya masih utang.'
                  : `Utang lunas pada ${formatTanggalJam(t.payments[t.payments.length - 1]?.tanggalBayar ?? t.createdAt)}.`}
              </p>
              {t.payments.map((p, idx) => (
                <div key={p.id} className="flex flex-col gap-1">
                  {idx > 0 && <div className="mb-1 h-px bg-line-soft" />}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] text-muted">
                      Cicilan ke-{idx + 1} · {formatTanggalJam(p.tanggalBayar)}
                    </span>
                    <span className="text-sm font-bold tabular-nums text-primary">
                      {formatRupiah(p.jumlahBayar)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] text-muted">Sisa utang setelah dibayar</span>
                    <span className="text-xs font-semibold tabular-nums text-primary-soft">
                      {formatRupiah(p.saldoSetelahBayar)}
                    </span>
                  </div>
                </div>
              ))}
            </DetailCard>
          </section>
        )}

        {/* Kartu Data Pembeli */}
        {(t.namaPembeli || t.noHpPembeli) && (
          <DetailCard title="Data pembeli">
            {t.namaPembeli && <DetailRow label="Nama" value={t.namaPembeli} />}
            {t.noHpPembeli && <DetailRow label="No. HP" value={t.noHpPembeli} />}
          </DetailCard>
        )}

        {/* Aksi Pembatalan / catatan batas waktu / catatan pembatalan */}
        {bisaVoid && (
          <div className="flex flex-col gap-1.5">
            <Button variant="destructive" className="w-full" onClick={() => onVoid(t)}>
              <Ban className="size-4" aria-hidden="true" />
              Batalkan Transaksi
            </Button>
            <p className="text-[11.5px] text-muted">
              Pembatalan bisa dilakukan maksimal 24 jam setelah transaksi disimpan.
            </p>
          </div>
        )}
        {!dibatalkan && !bisaVoid && (
          <CatatanAbu>
            Pembatalan hanya bisa dilakukan maksimal 24 jam setelah transaksi disimpan. Transaksi
            ini sudah melewati batas pembatalan 24 jam.
          </CatatanAbu>
        )}
      </div>
    </div>
  );
}

/* ─── Kartu daftar (pen Transaksi TRX-…) ──────────────────────────────────── */

function TransactionCard({
  t,
  aktif,
  onOpen,
}: {
  t: Transaction;
  aktif: boolean;
  onOpen: () => void;
}) {
  const dibatalkan = t.statusTransaksi === 'DIBATALKAN';
  // Tambahan: nama pembeli / produk teratas agar transaksi mudah dikenali selain dari kode.
  const konteks = t.namaPembeli?.trim() || ringkasanProdukTransaksi(t.items);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={aktif || undefined}
      aria-label={`Transaksi ${kodeTransaksi(t)}, ${formatRupiah(t.total)}${dibatalkan ? ', dibatalkan' : ''}`}
      className={cn(
        'press-scale flex w-full flex-col gap-2 rounded-[14px] border p-3 text-left transition-colors duration-150 ease-out',
        dibatalkan ? KELAS_KARTU_BATAL : 'border-line-soft bg-surface hover:bg-surface-muted',
        aktif && (dibatalkan ? 'border-solid border-accent' : 'border-accent'),
      )}
    >
      <div className="flex w-full items-center justify-between gap-2.5">
        <div className="flex min-w-0 flex-col gap-0.5">
          <KodeTransaksi t={t} />
          <span className="truncate text-[11.5px] text-muted">
            {formatWaktuRelatif(t.tanggal)} · {konteks}
          </span>
        </div>
        <StatusBadge t={t} />
      </div>
      <div className="flex w-full items-center justify-between gap-2.5">
        <span className="min-w-0 truncate text-xs text-muted">
          {ringkasJumlah(t)}
          {dibatalkan ? ', stok dikembalikan' : ''}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <NominalTransaksi t={t} className="text-[15px]">
            {formatRupiah(t.total)}
          </NominalTransaksi>
          <ChevronRight className="size-4 text-muted" aria-hidden="true" />
        </span>
      </div>
    </button>
  );
}

/** Isi panel detail kosong (lg+) saat daftar belum dimuat/ kosong. */
function DetailPlaceholder() {
  return (
    <div className="flex flex-col items-center gap-2.5 px-6 py-16 text-center">
      <div className="flex size-16 items-center justify-center rounded-full bg-surface-muted">
        <ReceiptText className="size-[26px] text-primary-soft" aria-hidden="true" />
      </div>
      <p className="text-[15px] font-semibold text-primary">Pilih transaksi</p>
      <p className="max-w-[260px] text-[12.5px] leading-normal text-muted">
        Pilih transaksi di daftar untuk melihat barang, pembayaran, dan tombol pembatalan.
      </p>
    </div>
  );
}

/**
 * Layar Riwayat (pen Yp3n6).
 * - Mobile: daftar → Detail Transaksi layar penuh (`?trx=<id>`, tombol kembali peramban ikut berfungsi).
 * - md (768–1023): daftar grid 2 kolom + paginasi bernomor; detail layar penuh dua kolom.
 * - lg+: master-detail — daftar (paginasi ringkas) | panel detail menempel. Tanpa `?trx=`
 *   transaksi pertama di halaman aktif dipilih otomatis (tidak ditulis ke URL, aman saat rotasi).
 */
export function RiwayatPage() {
  const [status, setStatus] = useState<StatusFilter>('SEMUA');
  const [voidFor, setVoidFor] = useState<Transaction | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isMd = useMediaQuery(MQ.md);
  const isLg = useMediaQuery(MQ.lg);
  const isXl = useMediaQuery(MQ.xl);
  const [page, setPage] = useState(1);

  // Rentang default dihitung sekali per mount agar query key stabil.
  const [defaultRange] = useState(rentangDefault);
  const [range, setRange] = useState(defaultRange);
  const [rangeOpen, setRangeOpen] = useState(false);

  const pageSize = usePageSize();
  const filters: TransactionFilters = { ...range, ...statusToFilters(status), limit: pageSize };

  // Paginasi server bernomor di semua layar (mobile ringkas), halaman berikutnya di-prefetch.
  const paged = useTransactionsPage(filters, page);
  const transactions = paged.data?.data ?? [];
  const { isLoading, isError, refetch } = paged;
  const total = paged.data?.pagination.total ?? transactions.length;
  const totalPages = paged.data?.pagination.totalPages ?? 1;
  const loaded = !!paged.data;

  const urlId = searchParams.get('trx');
  const selectedId = urlId ?? (isLg ? (transactions[0]?.id ?? null) : null);
  const detailQuery = useTransaction(selectedId ?? '');
  const selected = detailQuery.data ?? transactions.find((t) => t.id === selectedId) ?? null;

  function bukaDetail(id: string) {
    setSearchParams({ trx: id }, { state: { riwayatDetail: true }, replace: isLg });
  }
  function tutupDetail() {
    if ((location.state as { riwayatDetail?: boolean } | null)?.riwayatDetail) navigate(-1);
    else setSearchParams({}, { replace: true });
  }
  function gantiFilter(next: () => void) {
    next();
    setPage(1);
    // Pilihan lama mungkin tidak ada di hasil filter baru.
    if (isLg && urlId) setSearchParams({}, { replace: true });
  }

  const rangeSheet = (
    <DateRangeSheet
      open={rangeOpen}
      onClose={() => setRangeOpen(false)}
      value={{
        startDate: isoToInputValue(range.startDate),
        endDate: isoToInputValue(range.endDate),
      }}
      defaultValue={{
        startDate: isoToInputValue(defaultRange.startDate),
        endDate: isoToInputValue(defaultRange.endDate),
      }}
      onApply={(r) => {
        gantiFilter(() =>
          setRange({
            startDate: new Date(`${r.startDate}T00:00:00`).toISOString(),
            endDate: new Date(`${r.endDate}T23:59:59`).toISOString(),
          }),
        );
        setRangeOpen(false);
      }}
    />
  );

  /* Mobile & tablet potret: Detail Transaksi sebagai layar penuh (pen Q8YY2: header kembali + sub kode). */
  if (!isLg && selectedId) {
    return (
      <div className="flex flex-col gap-3">
        <ScreenHeader
          onBack={tutupDetail}
          title="Detail Transaksi"
          subtitle={selected ? kodeTransaksi(selected) : undefined}
        />
        {selected ? (
          <TransactionDetail t={selected} onVoid={setVoidFor} split={isMd} />
        ) : detailQuery.isError ? (
          <Card variant="warning" className="items-start">
            <p className="text-sm font-semibold text-warning">Transaksi tidak ditemukan.</p>
            <Button variant="secondary" className="mt-1 h-10 px-4 text-xs" onClick={tutupDetail}>
              Kembali ke riwayat
            </Button>
          </Card>
        ) : (
          <div className="flex flex-col gap-3" aria-busy="true">
            {[72, 120, 120].map((h, i) => (
              <div
                key={i}
                style={{ height: h }}
                className="animate-pulse rounded-[16px] bg-surface"
              />
            ))}
          </div>
        )}
        {voidFor && <VoidDialog t={voidFor} onClose={() => setVoidFor(null)} />}
      </div>
    );
  }

  const daftar = (
    <>
      {isLoading && (
        <div className="flex flex-col gap-2.5 md:grid md:grid-cols-2 lg:flex" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => (
            <div
              key={i}
              className="h-[78px] animate-pulse rounded-[14px] border border-line-soft bg-surface"
            />
          ))}
        </div>
      )}

      {isError && (
        <Card variant="warning" className="items-start">
          <p className="text-sm font-semibold text-warning">Gagal memuat riwayat.</p>
          <Button variant="secondary" className="mt-1 h-10 px-4 text-xs" onClick={() => refetch()}>
            Coba lagi
          </Button>
        </Card>
      )}

      {/* Empty State Rentang (pen): surface r16 p[24,20] gap12, ikon 72, judul 18/700, tombol 48 surface-muted */}
      {!isLoading && !isError && transactions.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-[16px] bg-surface px-5 py-12 text-center">
          <div className="flex size-[72px] items-center justify-center rounded-full bg-surface-muted">
            <CalendarX className="size-[30px] text-primary-soft" aria-hidden="true" />
          </div>
          <p className="text-lg font-bold text-primary">Tidak ada transaksi</p>
          <p className="max-w-[280px] text-[13px] leading-normal text-muted">
            Tidak ada transaksi pada {formatTanggalPendek(range.startDate)} –{' '}
            {formatTanggalPendek(range.endDate)}. Coba pilih tanggal lain atau
            status lain.
          </p>
          <Button
            variant="soft"
            className="h-12 text-[13.5px] text-primary"
            onClick={() => setRangeOpen(true)}
          >
            <CalendarDays className="size-4" aria-hidden="true" />
            Pilih Tanggal
          </Button>
        </div>
      )}

      {!isLoading && !isError && transactions.length > 0 && (
        <>
          <div
            className={cn(
              'flex flex-col gap-2.5 md:grid md:grid-cols-2 lg:flex',
              'transition-opacity duration-150 ease-out',
              paged.isPlaceholderData && 'opacity-60',
            )}
          >
            {transactions.map((t) => (
              <TransactionCard
                key={t.id}
                t={t}
                aktif={isLg && selectedId === t.id}
                onOpen={() => bukaDetail(t.id)}
              />
            ))}
          </div>
          <Pagination
            className="pt-1"
            page={page}
            totalPages={totalPages}
            total={total}
            pageSize={pageSize}
            onPage={setPage}
            itemLabel="transaksi"
            busy={paged.isPlaceholderData}
            compact={isLg && !isXl}
          />
        </>
      )}
    </>
  );

  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <ScreenHeader
        eyebrow="RIWAYAT"
        title="Transaksi"
        info={loaded ? `${total} transaksi ditemukan` : undefined}
      />

      {/* md+: rentang + status sebaris (toolbar), mobile bertumpuk seperti pen. */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        {/* Rentang Tanggal (pen): h52 p[0,14] gap10 surface r14 stroke line-soft */}
        <button
          type="button"
          aria-label="Pilih tanggal"
          onClick={() => setRangeOpen(true)}
          className="press-scale flex h-[52px] w-full items-center gap-2.5 rounded-segment border border-line-soft bg-surface px-3.5 text-left transition-colors duration-150 ease-out hover:bg-surface-muted md:w-[320px] md:shrink-0"
        >
          <CalendarDays className="size-[18px] shrink-0 text-primary-soft" aria-hidden="true" />
          <span className="flex min-w-0 flex-1 flex-col gap-px">
            <span className="text-[11.5px] font-semibold text-muted">Tanggal</span>
            <span className="truncate text-[13.5px] font-semibold text-primary">
              {formatTanggalPendek(range.startDate)} – {formatTanggalPendek(range.endDate)}
            </span>
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted" aria-hidden="true" />
        </button>

        <SegmentedFilter
          label="Status transaksi"
          options={STATUS_OPTIONS}
          value={status}
          onChange={(v) => gantiFilter(() => setStatus(v))}
          className="md:min-w-0 md:flex-1 lg:max-w-[420px]"
        />
      </div>

      {isLg ? (
        <div className="flex items-start gap-4 xl:gap-5">
          <div className="flex w-[360px] shrink-0 flex-col gap-2.5 xl:w-[400px]">{daftar}</div>
          <section
            aria-label="Detail transaksi"
            className="sticky top-6 flex max-h-[calc(100dvh-48px)] min-w-0 flex-1 flex-col overflow-hidden rounded-[20px] border border-line-soft bg-surface"
          >
            {selected ? (
              <>
                <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line-soft px-5 py-4">
                  <div className="flex min-w-0 flex-col gap-px">
                    <h2 className="truncate text-lg font-bold leading-tight text-primary">
                      Detail Transaksi
                    </h2>
                    <p className="truncate text-xs text-muted">
                      {kodeTransaksi(selected)} · {formatTanggalLengkap(selected.tanggal)}
                    </p>
                  </div>
                  <StatusBadge t={selected} />
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-bg p-4">
                  <TransactionDetail t={selected} onVoid={setVoidFor} split={isXl} hideIdentity />
                </div>
              </>
            ) : selectedId && !detailQuery.isError ? (
              <div className="flex flex-col gap-3 p-5" aria-busy="true">
                {[72, 120, 120].map((h, i) => (
                  <div
                    key={i}
                    style={{ height: h }}
                    className="animate-pulse rounded-[16px] bg-surface-muted"
                  />
                ))}
              </div>
            ) : (
              <DetailPlaceholder />
            )}
          </section>
        </div>
      ) : (
        daftar
      )}

      {voidFor && <VoidDialog t={voidFor} onClose={() => setVoidFor(null)} />}
      {rangeSheet}
    </div>
  );
}
