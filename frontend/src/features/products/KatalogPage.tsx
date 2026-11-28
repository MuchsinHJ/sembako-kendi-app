import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  ChevronRight,
  LayoutGrid,
  List,
  Package,
  Plus,
  SearchX,
  TriangleAlert,
} from 'lucide-react';
import { useProductCategories, useProductsPage } from './api';
import { ProductFormModal } from './components/ProductFormModal';
import { Button } from '@/components/Button';
import { Badge } from '@/components/Badge';
import { Card } from '@/components/Card';
import { ChipFilter } from '@/components/ChipFilter';
import { Pagination } from '@/components/Pagination';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SearchField } from '@/components/SearchField';
import { formatRupiah } from '@/lib/money';
import { MQ } from '@/lib/breakpoints';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { usePageSize } from '@/lib/usePageSize';
import { cn } from '@/lib/cn';
import { daftarKategori, gabungKategori, labelKategoriTipe } from './kategori';
import type { Product, ProductFilters, TipeFilter } from './types';

const TIPE_OPTIONS = [
  { value: 'SEMUA', label: 'Semua' },
  { value: 'MILIK_SENDIRI', label: 'Barang toko' },
  { value: 'TITIPAN', label: 'Titipan' },
] as const;

type Tampilan = 'grid' | 'list';
const VIEW_KEY = 'kendi.katalog.tampilan';

/** Pilihan grid/list md+ (ide .pen U4Fuey) disimpan per perangkat. */
function useTampilanKatalog(): [Tampilan, (v: Tampilan) => void] {
  const [view, setView] = useState<Tampilan>(() => {
    try {
      return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });
  function simpan(v: Tampilan) {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* penyimpanan diblokir: pilihan tetap berlaku di sesi ini */
    }
  }
  return [view, simpan];
}

/**
 * Status tampilan satu produk. Bagian katalog sudah memisahkan dijual / habis / tidak dijual,
 * badge mempertegas plus menandai stok menipis (warna + teks, bukan warna saja).
 */
function statusProduk(p: Product): { label: string; variant: 'lunas' | 'peringatan' | 'netral' } {
  if (p.status === 'NONAKTIF') return { label: 'Tidak dijual', variant: 'netral' };
  if (p.stok === 0) return { label: 'Stok habis', variant: 'netral' };
  if (p.stok <= p.stokMinimum) return { label: 'Menipis', variant: 'peringatan' };
  return { label: 'Dijual', variant: 'lunas' };
}

function tipeLabel(p: Product) {
  return p.tipe === 'TITIPAN'
    ? p.consignor?.nama
      ? `Titipan · ${p.consignor.nama}`
      : 'Titipan'
    : 'Barang toko';
}

/**
 * Baris produk (pen Produk - Beras Ramos 5 kg): surface r14 p10 gap10 stroke line-soft.
 * Thumb 52 r10 · info gap 3 (nama 14/600, kategori 12/500 muted, harga 13/700) ·
 * kolom status w78 gap5 (badge + stok 12/600: warning bila menipis) · chevron 16.
 * Tidak dijual / stok habis: nama/harga/ikon/stok memakai muted.
 */
function ProductRow({ product }: { product: Product }) {
  const menipis = product.stok <= product.stokMinimum;
  const redup = product.status === 'NONAKTIF' || product.stok === 0;
  const s = statusProduk(product);
  return (
    <Link
      to={`/produk/${product.id}`}
      className="press-scale card-hover flex items-center gap-2.5 rounded-[14px] border border-line-soft bg-surface p-2.5"
    >
      <div className="flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-surface-muted">
        {product.fotoUrl ? (
          <img
            src={product.fotoUrl}
            alt=""
            className={cn(
              'size-full object-cover outline outline-1 -outline-offset-1 outline-black/10',
              redup && 'opacity-60',
            )}
          />
        ) : (
          <Package
            className={cn('size-5', redup ? 'text-muted' : 'text-primary-soft')}
            aria-hidden="true"
          />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <p className={cn('truncate text-sm font-semibold', redup ? 'text-muted' : 'text-primary')}>
          {product.nama}
        </p>
        <p className="truncate text-xs font-medium text-muted">{labelKategoriTipe(product)}</p>
        <p
          className={cn(
            'text-[13px] font-bold tabular-nums',
            redup ? 'text-muted' : 'text-primary',
          )}
        >
          {formatRupiah(product.hargaJual)}
        </p>
      </div>
      <div className="flex w-[92px] shrink-0 flex-col items-end gap-[5px]">
        <Badge variant={s.variant} label={s.label} />
        <span
          className={cn(
            'text-xs font-semibold tabular-nums',
            redup ? 'text-muted' : menipis ? 'text-warning' : 'text-primary-soft',
          )}
        >
          Stok {product.stok}
        </span>
      </div>
      <ChevronRight
        className={cn('size-4 shrink-0', redup ? 'text-muted' : 'text-primary-soft')}
        aria-hidden="true"
      />
    </Link>
  );
}

/**
 * Baris tabel md+ (tampilan daftar): kolom produk · tipe · harga jual · stok · status.
 * Tinggi 64 (target sentuh), angka rata kanan tabular.
 */
function ProductTableRow({ product }: { product: Product }) {
  const menipis = product.stok <= product.stokMinimum;
  const redup = product.status === 'NONAKTIF' || product.stok === 0;
  const s = statusProduk(product);
  return (
    <Link
      to={`/produk/${product.id}`}
      className="grid min-h-16 grid-cols-[minmax(0,1fr)_120px_120px_88px_104px_20px] items-center gap-3 px-4 py-2 transition-colors duration-150 ease-out hover:bg-surface-muted"
    >
      <span className="flex min-w-0 items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-surface-muted">
          {product.fotoUrl ? (
            <img
              src={product.fotoUrl}
              alt=""
              className={cn(
                'size-full object-cover outline outline-1 -outline-offset-1 outline-black/10',
                redup && 'opacity-60',
              )}
            />
          ) : (
            <Package
              className={cn('size-[18px]', redup ? 'text-muted' : 'text-primary-soft')}
              aria-hidden="true"
            />
          )}
        </span>
        <span className="flex min-w-0 flex-col gap-px">
          <span
            className={cn('truncate text-sm font-semibold', redup ? 'text-muted' : 'text-primary')}
          >
            {product.nama}
          </span>
          <span className="truncate text-xs text-muted">{product.kategori}</span>
        </span>
      </span>
      <span className="truncate text-[12.5px] text-muted">{tipeLabel(product)}</span>
      <span
        className={cn(
          'text-right text-sm font-bold tabular-nums',
          redup ? 'text-muted' : 'text-primary',
        )}
      >
        {formatRupiah(product.hargaJual)}
      </span>
      <span
        className={cn(
          'flex items-center justify-end gap-1 text-[13px] font-semibold tabular-nums',
          redup ? 'text-muted' : menipis ? 'text-warning' : 'text-primary-soft',
        )}
      >
        {menipis && !redup && <TriangleAlert className="size-3.5" aria-hidden="true" />}
        {product.stok}
      </span>
      <span className="flex justify-end">
        <Badge variant={s.variant} label={s.label} />
      </span>
      <ChevronRight className="size-4 text-muted" aria-hidden="true" />
    </Link>
  );
}

function SkeletonRow() {
  return (
    <div className="flex animate-pulse items-center gap-2.5 rounded-[14px] border border-line-soft bg-surface p-2.5">
      <div className="size-[52px] rounded-[10px] bg-muted-soft" />
      <div className="flex-1 space-y-2">
        <div className="h-3.5 w-2/3 rounded bg-muted-soft" />
        <div className="h-3 w-1/2 rounded bg-muted-soft" />
        <div className="h-3.5 w-1/3 rounded bg-muted-soft" />
      </div>
    </div>
  );
}

/** Kartu produk md+ (06 §5.1; canvas Tablet/Desktop Katalog): gambar + badge + info bawah. */
function ProductCard({ product }: { product: Product }) {
  const menipis = product.stok <= product.stokMinimum;
  const redup = product.status === 'NONAKTIF' || product.stok === 0;
  const s = statusProduk(product);
  return (
    <Link
      to={`/produk/${product.id}`}
      className="press-scale card-hover flex flex-col overflow-hidden rounded-[16px] border border-line-soft bg-surface focus:outline-none focus:ring-2 focus:ring-accent/40"
    >
      <div
        className={cn(
          'relative flex aspect-[4/3] items-center justify-center bg-surface-muted',
          redup && 'opacity-55',
        )}
      >
        <div className="absolute left-3 top-3">
          <Badge variant={s.variant} label={s.label} />
        </div>
        {product.tipe === 'TITIPAN' && (
          <div className="absolute right-3 top-3">
            <Badge variant="netral" label="Titipan" dot={false} />
          </div>
        )}
        {product.fotoUrl ? (
          <img src={product.fotoUrl} alt="" className="size-full object-cover" />
        ) : (
          <Package className="size-12 text-accent" aria-hidden="true" />
        )}
      </div>
      <div className="flex flex-col gap-1 p-3.5">
        <p
          className={cn(
            'line-clamp-2 text-[14.5px] font-semibold leading-snug',
            redup ? 'text-muted' : 'text-primary',
          )}
        >
          {product.nama}
        </p>
        <p className="text-xs text-muted">{product.kategori}</p>
        <p
          className={cn(
            'text-[18px] font-bold tabular-nums',
            redup ? 'text-muted' : 'text-primary',
          )}
        >
          {formatRupiah(product.hargaJual)}
        </p>
        <span
          className={cn(
            'flex items-center gap-1 text-xs font-semibold',
            menipis && !redup ? 'text-warning' : 'text-muted',
          )}
        >
          {menipis && !redup && <TriangleAlert className="size-3.5" aria-hidden="true" />}
          Sisa {product.stok}
        </span>
      </div>
    </Link>
  );
}

/** Kartu ringkasan sebaris md+: menunjukkan jumlah per bagian, ketuk untuk menuju bagian itu. */
function SummaryButton({
  label,
  value,
  hint,
  tone = 'surface',
  onClick,
}: {
  label: string;
  value: number | string;
  hint?: string | undefined;
  tone?: 'surface' | 'warning';
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'press-scale flex min-w-0 flex-col gap-0.5 rounded-[16px] border px-4 py-3 text-left transition-colors duration-150 ease-out',
        tone === 'warning'
          ? 'border-transparent bg-warning-soft'
          : 'border-line-soft bg-surface hover:bg-surface-muted',
      )}
    >
      <span
        className={cn('text-xs font-medium', tone === 'warning' ? 'text-warning' : 'text-muted')}
      >
        {label}
      </span>
      <span className="text-[22px] font-bold leading-tight tabular-nums text-primary">{value}</span>
      {hint && <span className="truncate text-xs text-muted">{hint}</span>}
    </button>
  );
}

type BagianKey = 'siap' | 'habis' | 'tidak';

const BAGIAN: Record<
  BagianKey,
  { judul: string; ket: string; filter: Pick<ProductFilters, 'status' | 'stok'> }
> = {
  siap: {
    judul: 'Siap dijual',
    ket: 'Bisa dipilih saat mencatat transaksi.',
    filter: { status: 'AKTIF', stok: 'tersedia' },
  },
  habis: {
    judul: 'Stok habis',
    ket: 'Tidak muncul di Transaksi sampai stoknya ditambah.',
    filter: { status: 'AKTIF', stok: 'habis' },
  },
  tidak: {
    judul: 'Tidak dijual',
    ket: 'Produk yang dihentikan. Untuk menjualnya lagi, buka produk lalu ubah statusnya ke Dijual.',
    filter: { status: 'NONAKTIF' },
  },
};

const URUTAN: readonly BagianKey[] = ['siap', 'habis', 'tidak'];

/** Satu bagian katalog: judul + jumlah, daftar (grid/tabel/list), paginasi server sendiri. */
function KatalogBagian({
  bagian,
  products,
  total,
  page,
  totalPages,
  pageSize,
  onPage,
  busy,
  isMd,
  tampilan,
  terlipat,
  onToggle,
  sectionRef,
}: {
  bagian: BagianKey;
  products: Product[];
  total: number;
  page: number;
  totalPages: number;
  pageSize: number;
  onPage: (p: number) => void;
  busy: boolean;
  isMd: boolean;
  tampilan: Tampilan;
  /** Hanya bagian yang bisa dilipat (Tidak dijual). */
  terlipat?: boolean;
  onToggle?: () => void;
  sectionRef: (el: HTMLElement | null) => void;
}) {
  const info = BAGIAN[bagian];
  const headingId = useId();
  const listId = useId();
  const bisaLipat = onToggle !== undefined;

  const judul = (
    <span className="flex min-w-0 flex-1 flex-col gap-px text-left">
      <span className="flex items-baseline gap-2">
        <span id={headingId} className="text-[15px] font-bold text-primary">
          {info.judul}
        </span>
        <span className="text-[13px] font-semibold tabular-nums text-muted">{total}</span>
      </span>
      <span className="text-xs text-muted">{info.ket}</span>
    </span>
  );

  let isi: ReactNode;
  if (isMd && tampilan === 'grid') {
    /* Tablet 2–3 kolom, Desktop 4 kolom (06 §5.1): kartu bergambar (canvas qsy7c/U4Fuey). */
    isi = (
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-3 xl:grid-cols-4 xl:gap-[18px]">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    );
  } else if (isMd) {
    isi = (
      <div className="overflow-hidden rounded-[16px] border border-line-soft bg-surface">
        <div
          aria-hidden="true"
          className="grid h-10 grid-cols-[minmax(0,1fr)_120px_120px_88px_104px_20px] items-center gap-3 border-b border-line-soft bg-surface-muted/60 px-4 text-xs font-semibold text-muted"
        >
          <span>Produk</span>
          <span>Tipe</span>
          <span className="text-right">Harga jual</span>
          <span className="text-right">Stok</span>
          <span className="text-right">Status</span>
          <span />
        </div>
        <ul className="divide-y divide-line-soft">
          {products.map((p) => (
            <li key={p.id}>
              <ProductTableRow product={p} />
            </li>
          ))}
        </ul>
      </div>
    );
  } else {
    /* Mobile (pen Daftar Produk): list vertikal gap 10 */
    isi = (
      <div className="flex flex-col gap-2.5">
        {products.map((p) => (
          <ProductRow key={p.id} product={p} />
        ))}
      </div>
    );
  }

  return (
    <section
      ref={sectionRef}
      aria-labelledby={headingId}
      className="flex scroll-mt-4 flex-col gap-2.5 md:gap-3"
    >
      {bisaLipat ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!terlipat}
          aria-controls={listId}
          className="press-scale -mx-1 flex min-h-11 items-center gap-3 rounded-[14px] px-1 py-1 transition-colors duration-150 ease-out hover:bg-surface"
        >
          {judul}
          <span className="flex h-11 shrink-0 items-center gap-1 text-xs font-semibold text-primary-soft">
            {terlipat ? 'Tampilkan' : 'Sembunyikan'}
            <ChevronDown
              className={cn(
                'size-4 motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out',
                !terlipat && 'rotate-180',
              )}
              aria-hidden="true"
            />
          </span>
        </button>
      ) : (
        <div className="flex min-h-11 items-center">{judul}</div>
      )}
      {!terlipat && (
        <div id={listId} className="flex flex-col gap-3">
          <div className={cn('transition-opacity duration-150 ease-out', busy && 'opacity-60')}>
            {isi}
          </div>
          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            pageSize={pageSize}
            onPage={onPage}
            itemLabel={`produk ${info.judul.toLowerCase()}`}
            busy={busy}
          />
        </div>
      )}
    </section>
  );
}

/**
 * Layar Katalog. Produk dibagi tiga bagian berurutan, masing-masing berpaginasi server sendiri:
 * Siap dijual (aktif, stok > 0) · Stok habis (aktif, stok 0) · Tidak dijual (nonaktif, terlipat).
 * Pencarian, filter tipe & kategori berlaku ke ketiganya. md+: grid/list + kartu ringkasan.
 */
export function KatalogPage() {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [tipe, setTipe] = useState<TipeFilter>('SEMUA');
  const [katAktif, setKatAktif] = useState('SEMUA');
  const [formOpen, setFormOpen] = useState(false);
  const [tidakDijualTerbuka, setTidakDijualTerbuka] = useState(false);
  const pageSize = usePageSize();
  const isMd = useMediaQuery(MQ.md);
  const [tampilan, setTampilan] = useTampilanKatalog();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const base: ProductFilters = {
    search: debounced,
    tipe,
    limit: pageSize,
    ...(katAktif !== 'SEMUA' ? { kategori: katAktif } : {}),
  };

  // Halaman tiap bagian kembali ke 1 saat filter berubah.
  const filterKey = JSON.stringify(base);
  const [pages, setPages] = useState<Record<BagianKey, number>>({ siap: 1, habis: 1, tidak: 1 });
  const [filterKeySebelumnya, setFilterKeySebelumnya] = useState(filterKey);
  if (filterKey !== filterKeySebelumnya) {
    setFilterKeySebelumnya(filterKey);
    setPages({ siap: 1, habis: 1, tidak: 1 });
  }

  const siap = useProductsPage({ ...base, ...BAGIAN.siap.filter }, pages.siap);
  const habis = useProductsPage({ ...base, ...BAGIAN.habis.filter }, pages.habis);
  const tidak = useProductsPage({ ...base, ...BAGIAN.tidak.filter }, pages.tidak);
  const queries = { siap, habis, tidak };

  const isLoading = URUTAN.some((k) => queries[k].isLoading);
  const isError = URUTAN.some((k) => queries[k].isError);
  const loaded = URUTAN.every((k) => !!queries[k].data);
  const totalOf = (k: BagianKey) => queries[k].data?.pagination.total ?? 0;
  const total = URUTAN.reduce((s, k) => s + totalOf(k), 0);
  const filterAktif = tipe !== 'SEMUA' || katAktif !== 'SEMUA';
  const katalogKosong = loaded && !isError && total === 0 && !debounced && !filterAktif;
  const tidakDitemukan = loaded && !isError && total === 0 && !katalogKosong;
  const menipisCount = (siap.data?.data ?? []).filter((p) => p.stok <= p.stokMinimum).length;

  const sectionEls = useRef<Partial<Record<BagianKey, HTMLElement | null>>>({});
  function keBagian(k: BagianKey) {
    if (k === 'tidak') setTidakDijualTerbuka(true);
    requestAnimationFrame(() => sectionEls.current[k]?.scrollIntoView({ block: 'start' }));
  }
  function gantiHalaman(k: BagianKey, p: number) {
    setPages((prev) => ({ ...prev, [k]: p }));
    // Judul bagian kembali terlihat bila pengguna sudah menggulir melewatinya.
    const el = sectionEls.current[k];
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
  }

  function kosongkanPencarian() {
    setSearch('');
    setDebounced('');
    setTipe('SEMUA');
    setKatAktif('SEMUA');
  }

  // Daftar kategori dasar (tidak terpengaruh oleh filter kategori aktif agar pilihan tidak hilang).
  const { data: baseCategories = [] } = useProductCategories({ tipe });
  const kategoriList = useMemo(() => {
    const termuat = [siap.data, habis.data, tidak.data].flatMap((d) => d?.data ?? []);
    return gabungKategori(baseCategories, daftarKategori(termuat.map((p) => p.kategori)));
  }, [baseCategories, siap.data, habis.data, tidak.data]);

  const chipTipe = (
    <div role="group" aria-label="Filter tipe produk" className="flex flex-wrap gap-2">
      {TIPE_OPTIONS.map((opt) => (
        <ChipFilter
          key={opt.value}
          active={tipe === opt.value}
          onClick={() => setTipe(opt.value)}
          aria-label={`Tipe ${opt.label}`}
        >
          {opt.label}
        </ChipFilter>
      ))}
    </div>
  );

  const chipKategori = kategoriList.length > 0 && (
    <div
      role="group"
      aria-label="Filter kategori"
      className="chip-scroller -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
    >
      <ChipFilter active={katAktif === 'SEMUA'} onClick={() => setKatAktif('SEMUA')}>
        Semua Kategori
      </ChipFilter>
      {kategoriList.map((k) => (
        <ChipFilter
          key={k.key}
          active={katAktif === k.key}
          onClick={() => setKatAktif(k.key)}
          aria-label={`Kategori ${k.label}`}
        >
          {k.label}
        </ChipFilter>
      ))}
    </div>
  );

  return (
    <div className="flex flex-col gap-3 md:gap-4">
      {/* Header: tombol tambah di kanan atas — pill ringkas "Tambah" (mobile), "Tambah Produk" (md+). */}
      <ScreenHeader
        eyebrow="KATALOG"
        title="Produk"
        info={loaded && !katalogKosong ? `${total} produk` : undefined}
        action={
          <Button
            className="h-11 shrink-0 gap-1.5 ps-3.5 pe-4 text-sm md:gap-2 md:ps-4 md:pe-5"
            aria-label="Tambah Produk"
            onClick={() => setFormOpen(true)}
          >
            <Plus className="size-4" aria-hidden="true" />
            <span className="md:hidden">Tambah</span>
            <span className="hidden md:inline">Tambah Produk</span>
          </Button>
        }
      />

      {isMd && !katalogKosong && (
        <div className="grid grid-cols-3 gap-3">
          <SummaryButton
            label="Siap dijual"
            value={siap.data ? totalOf('siap') : '–'}
            hint={menipisCount > 0 ? `${menipisCount} stoknya menipis` : undefined}
            onClick={() => keBagian('siap')}
          />
          <SummaryButton
            label="Stok habis"
            value={habis.data ? totalOf('habis') : '–'}
            tone={totalOf('habis') > 0 ? 'warning' : 'surface'}
            onClick={() => keBagian('habis')}
          />
          <SummaryButton
            label="Tidak dijual"
            value={tidak.data ? totalOf('tidak') : '–'}
            onClick={() => keBagian('tidak')}
          />
        </div>
      )}

      {!katalogKosong &&
        (isMd ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <SearchField
                  value={search}
                  onChange={setSearch}
                  placeholder="Cari nama atau kategori produk"
                />
              </div>
              <div
                role="radiogroup"
                aria-label="Tampilan"
                className="flex h-[52px] shrink-0 gap-1 rounded-segment bg-surface-muted p-1"
              >
                {(
                  [
                    ['grid', 'Tampilan grid', LayoutGrid],
                    ['list', 'Tampilan daftar', List],
                  ] as const
                ).map(([v, label, Icon]) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={tampilan === v}
                    aria-label={label}
                    onClick={() => setTampilan(v)}
                    className={cn(
                      'press-scale flex w-11 items-center justify-center rounded-segment-active border transition-colors duration-150 ease-out',
                      tampilan === v
                        ? 'border-line-soft bg-surface text-primary'
                        : 'border-transparent text-muted hover:bg-surface/70',
                    )}
                  >
                    <Icon className="size-[18px]" strokeWidth={2.25} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
            {chipTipe}
            {chipKategori}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <SearchField
              value={search}
              onChange={setSearch}
              placeholder="Cari nama atau kategori produk"
            />
            {chipTipe}
            {chipKategori}
          </div>
        ))}

      {isLoading && (
        <div className="flex flex-col gap-2.5 md:grid md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <SkeletonRow key={i} />
          ))}
        </div>
      )}

      {isError && (
        <Card variant="warning" className="items-start">
          <p className="text-sm font-semibold text-warning">Gagal memuat produk.</p>
          <p className="text-xs text-warning">Periksa koneksi lalu coba lagi.</p>
          <Button
            variant="secondary"
            className="mt-1 h-10 px-4 text-xs"
            onClick={() => URUTAN.forEach((k) => void queries[k].refetch())}
          >
            Coba lagi
          </Button>
        </Card>
      )}

      {/* Empty State Katalog (pen v5AKiZ): ikon 72 bulat, judul 18/600, keterangan 13 w280, CTA 48 */}
      {katalogKosong && (
        <div className="flex flex-1 flex-col items-center justify-center gap-3.5 p-5 text-center md:rounded-[20px] md:bg-surface md:py-16">
          <div className="flex size-[72px] items-center justify-center rounded-full bg-surface-muted">
            <Package className="size-[30px] text-primary-soft" aria-hidden="true" />
          </div>
          <p className="text-lg font-semibold text-primary">Belum ada produk</p>
          <p className="max-w-[280px] text-[13px] leading-normal text-muted">
            Tambahkan produk pertama Anda supaya bisa dipilih saat mencatat transaksi.
          </p>
          <Button className="h-12 gap-[7px] px-6 text-sm" onClick={() => setFormOpen(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Tambah Produk
          </Button>
        </div>
      )}

      {/* Empty State Pencarian (pen LlckD): ikon 72, judul 18/600, keterangan 13 w270, tombol garis 48 */}
      {tidakDitemukan && (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-5 text-center md:rounded-[20px] md:bg-surface md:py-14">
          <div className="flex size-[72px] items-center justify-center rounded-full bg-surface-muted">
            <SearchX className="size-[30px] text-primary-soft" aria-hidden="true" />
          </div>
          <p className="text-lg font-semibold text-primary">Produk tidak ditemukan</p>
          <p className="max-w-[270px] text-[13px] leading-normal text-muted">
            {debounced
              ? `Tidak ada produk dengan nama “${debounced}”. Coba kata lain atau kosongkan pencarian.`
              : 'Tidak ada produk yang cocok dengan filter ini. Coba pilih filter lain.'}
          </p>
          <Button
            variant="secondary"
            className="h-12 px-[22px] text-[12.5px]"
            onClick={kosongkanPencarian}
          >
            {debounced ? 'Kosongkan Pencarian' : 'Reset Filter'}
          </Button>
        </div>
      )}

      {!isLoading &&
        !isError &&
        URUTAN.map((k) => {
          const q = queries[k];
          if (!q.data || q.data.pagination.total === 0) return null;
          return (
            <KatalogBagian
              key={k}
              bagian={k}
              products={q.data.data}
              total={q.data.pagination.total}
              page={pages[k]}
              totalPages={q.data.pagination.totalPages}
              pageSize={pageSize}
              onPage={(p) => gantiHalaman(k, p)}
              busy={q.isPlaceholderData}
              isMd={isMd}
              tampilan={tampilan}
              sectionRef={(el) => {
                sectionEls.current[k] = el;
              }}
              {...(k === 'tidak'
                ? {
                    terlipat: !tidakDijualTerbuka,
                    onToggle: () => setTidakDijualTerbuka((v) => !v),
                  }
                : {})}
            />
          );
        })}

      <ProductFormModal open={formOpen} onClose={() => setFormOpen(false)} />
    </div>
  );
}
