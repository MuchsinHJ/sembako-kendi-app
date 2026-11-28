import { useEffect, useMemo, useState } from 'react';
import { Package, Plus, ShoppingBasket } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useProductCategories, useProductsPage } from '@/features/products/api';
import { usePageSize } from '@/lib/usePageSize';
import { useKeyboardBottomStyle } from '@/lib/useVirtualKeyboard';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ChipFilter } from '@/components/ChipFilter';
import { Pagination } from '@/components/Pagination';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SearchField } from '@/components/SearchField';
import { formatRupiah } from '@/lib/money';
import { formatTanggalPanjang } from '@/lib/date';
import { ApiError } from '@/lib/http';
import { cn } from '@/lib/cn';
import { MQ } from '@/lib/breakpoints';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { daftarKategori, gabungKategori } from '@/features/products/kategori';
import { useCreateTransaction } from '../api';
import { BerhasilStep, KeranjangStep, KonfirmasiStep } from './PosCheckout';
import { ringkasItem, totalKeranjang } from '../utils';
import type { CartItem, Transaction } from '../types';
import type { Product } from '@/features/products/types';

type Langkah = 'pilih' | 'keranjang' | 'konfirmasi' | 'berhasil';
const LANGKAH: readonly Langkah[] = ['pilih', 'keranjang', 'konfirmasi', 'berhasil'];
type LangkahPanel = 'keranjang' | 'konfirmasi' | 'berhasil';

/**
 * Baris produk POS mobile (pen Produk - Beras Ramos 5 kg): h56 p6 gap10 surface r14,
 * thumb 44 r10 · nama 14/600 + harga 13/700 · stok 12 · tombol + 44 surface-muted.
 * Tombol + berubah primary bila produk sudah di keranjang (umpan balik tambahan).
 */
function ProductRow({
  product,
  qty,
  onChange,
}: {
  product: Product;
  qty: number;
  onChange: (p: Product, q: number) => void;
}) {
  const habis = qty >= product.stok;
  return (
    <div className="flex h-14 items-center gap-2.5 rounded-[14px] bg-surface p-1.5">
      <Link
        to={`/produk/${product.id}`}
        className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-surface-muted"
        aria-label={`Lihat ${product.nama}`}
      >
        {product.fotoUrl ? (
          <img
            src={product.fotoUrl}
            alt=""
            className="size-full object-cover outline outline-1 -outline-offset-1 outline-black/10"
          />
        ) : (
          <Package className="size-[18px] text-primary-soft" aria-hidden="true" />
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-px">
        <p className="truncate text-sm font-semibold text-primary">{product.nama}</p>
        <div className="flex items-baseline gap-1.5">
          <span className="text-[13px] font-bold tabular-nums text-primary">
            {formatRupiah(product.hargaJual)}
          </span>
          <span
            className={cn(
              'text-xs',
              product.stok <= product.stokMinimum ? 'text-warning' : 'text-muted',
            )}
          >
            {product.stok === 0 ? 'Stok habis' : `Stok ${product.stok}`}
          </span>
          {qty > 0 && (
            <span className="text-xs font-semibold text-primary-soft">· {qty} di keranjang</span>
          )}
        </div>
      </div>
      <button
        type="button"
        aria-label={`Tambah ${product.nama}`}
        disabled={habis}
        onClick={() => onChange(product, qty + 1)}
        className={cn(
          'press-scale flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-40',
          qty > 0
            ? 'bg-primary text-bg'
            : 'bg-surface-muted text-primary enabled:hover:bg-muted-soft',
        )}
      >
        <Plus className="size-[18px]" aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Tile produk POS md+ (turunan baris mobile, menyimpang dari kartu bergambar besar .pen uGvXh):
 * thumb 64 r12 + nama 2 baris + harga 15/700 + stok, tombol + 44 di kanan bawah.
 * Lebih padat (≈4 baris terlihat di 1024×768) dan tetap nyaman disentuh.
 * Garis primary-soft menandai produk yang sudah di keranjang (+ label jumlah).
 */
function ProductTile({
  product,
  qty,
  onChange,
}: {
  product: Product;
  qty: number;
  onChange: (p: Product, q: number) => void;
}) {
  const habis = qty >= product.stok;
  const menipis = product.stok <= product.stokMinimum;
  return (
    <div
      className={cn(
        'flex items-stretch gap-3 rounded-[16px] border bg-surface p-2.5 transition-colors duration-150 ease-out',
        qty > 0 ? 'border-primary-soft' : 'border-line-soft',
      )}
    >
      <div className="relative shrink-0 self-center">
        <Link
          to={`/produk/${product.id}`}
          className="flex size-16 items-center justify-center overflow-hidden rounded-[12px] bg-surface-muted"
          aria-label={`Lihat ${product.nama}`}
        >
          {product.fotoUrl ? (
            <img
              src={product.fotoUrl}
              alt=""
              className="size-full object-cover outline outline-1 -outline-offset-1 outline-black/10"
            />
          ) : (
            <Package className="size-6 text-primary-soft" aria-hidden="true" />
          )}
        </Link>
        {qty > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-[22px] min-w-[22px] items-center justify-center rounded-full border-2 border-surface bg-primary px-1 text-[11px] font-bold tabular-nums text-bg">
            {qty}
            <span className="sr-only"> di keranjang</span>
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-1">
        <p className="line-clamp-2 text-sm font-semibold leading-snug text-primary">
          {product.nama}
        </p>
        <div className="flex items-end justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-px">
            <span className="text-[15px] font-bold tabular-nums text-primary">
              {formatRupiah(product.hargaJual)}
            </span>
            <span
              className={cn(
                'truncate text-xs tabular-nums',
                menipis ? 'text-warning' : 'text-muted',
              )}
            >
              {product.stok === 0 ? 'Stok habis' : `Stok ${product.stok}`}
            </span>
          </div>
          <button
            type="button"
            aria-label={`Tambah ${product.nama}`}
            disabled={habis}
            onClick={() => onChange(product, qty + 1)}
            className={cn(
              'press-scale flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-40',
              qty > 0
                ? 'bg-primary text-bg'
                : 'bg-surface-muted text-primary enabled:hover:bg-muted-soft',
            )}
          >
            <Plus className="size-[18px]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Layar POS. Mobile = alur 4 langkah (pen TO213 → p6iFM → NOO66/Iz4Nr → maq6j/lhvUF),
 * langkah disimpan di `?langkah=` agar tombol kembali peramban berfungsi.
 * md+: dua panel — produk (paginasi bernomor) | panel checkout yang menjalankan langkah
 * Keranjang → Konfirmasi → Selesai di tempat, memakai komponen langkah yang sama dengan mobile.
 */
export function PosPage() {
  const isMd = useMediaQuery(MQ.md);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const langkahParam = searchParams.get('langkah') as Langkah | null;
  const langkah: Langkah =
    !isMd && langkahParam && LANGKAH.includes(langkahParam) ? langkahParam : 'pilih';
  const [panelStep, setPanelStep] = useState<LangkahPanel>('keranjang');

  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [cart, setCart] = useState<Map<string, CartItem>>(new Map());
  const [uang, setUang] = useState('');
  const [namaPembeli, setNamaPembeli] = useState('');
  const [noHp, setNoHp] = useState('');
  const [namaError, setNamaError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [hasil, setHasil] = useState<Transaction | null>(null);
  const [page, setPage] = useState(1);
  const [katAktif, setKatAktif] = useState('SEMUA');
  const create = useCreateTransaction();
  const pageSize = usePageSize();
  // Bar keranjang menempel di bawah; saat keyboard virtual terbuka (mis. mengetik pencarian)
  // bar naik tepat di atas keyboard (BottomNav disembunyikan), bukan hilang.
  const keranjangBarStyle = useKeyboardBottomStyle();

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debounced, katAktif]);

  const cartItems = [...cart.values()];
  const cartCount = cartItems.reduce((s, i) => s + i.qty, 0);
  const cartTotal = totalKeranjang(cartItems);

  // Penjaga langkah: keranjang/konfirmasi butuh isi, berhasil butuh hasil transaksi.
  useEffect(() => {
    const butuhIsi =
      (langkah === 'keranjang' || langkah === 'konfirmasi') && cart.size === 0 && !hasil;
    const tanpaHasil = langkah === 'berhasil' && !hasil;
    if (butuhIsi || tanpaHasil) setSearchParams({}, { replace: true });
  }, [langkah, cart.size, hasil, setSearchParams]);

  // Panel md+: konfirmasi tanpa isi kembali ke keranjang.
  useEffect(() => {
    if (panelStep === 'konfirmasi' && cart.size === 0) setPanelStep('keranjang');
  }, [panelStep, cart.size]);

  function keLangkah(next: Langkah) {
    setSearchParams({ langkah: next }, { state: { posStep: true } });
  }

  function kembali() {
    if ((location.state as { posStep?: boolean } | null)?.posStep) navigate(-1);
    else
      setSearchParams(langkah === 'konfirmasi' ? { langkah: 'keranjang' } : {}, { replace: true });
  }

  const cari = {
    ...(debounced ? { search: debounced } : {}),
    ...(katAktif !== 'SEMUA' ? { kategori: katAktif } : {}),
  };
  // Hanya produk yang bisa dijual: aktif DAN stok > 0. Halaman server bernomor di semua layar.
  const paged = useProductsPage(
    { status: 'AKTIF', stok: 'tersedia', limit: pageSize, ...cari },
    page,
  );
  // Jumlah produk aktif yang stoknya habis (cukup total, limit 1) untuk catatan kecil.
  const habis = useProductsPage({ status: 'AKTIF', stok: 'habis', limit: 1, ...cari }, 1);
  const jumlahHabis = habis.data?.pagination.total ?? 0;
  const { isLoading, isError, refetch } = paged;
  const totalProducts = paged.data?.pagination.total ?? 0;

  function setQty(product: Product, qty: number) {
    // Panel md+: menambah produk setelah transaksi tersimpan memulai transaksi baru;
    // mengubah isi saat konfirmasi kembali ke Keranjang supaya uang diterima diperiksa ulang.
    if (isMd && panelStep === 'berhasil') resetPembayaran();
    if (isMd && panelStep !== 'keranjang') setPanelStep('keranjang');
    setCart((prev) => {
      const next = new Map(prev);
      // Validasi stok di klien (backend tetap sumber kebenaran).
      const capped = Math.min(qty, product.stok);
      if (capped <= 0) next.delete(product.id);
      else next.set(product.id, { product, qty: capped });
      return next;
    });
  }

  function simpanTransaksi() {
    setFormError(null);
    const uangNumber = Number(uang || '0');
    const utang = uangNumber < cartTotal;
    if (utang && !namaPembeli.trim()) {
      setNamaError('Nama pembeli wajib diisi untuk transaksi utang.');
      return;
    }
    setNamaError(null);
    create.mutate(
      {
        items: cartItems.map((i) => ({ productId: i.product.id, jumlah: i.qty })),
        uangDiterima: uangNumber,
        ...(namaPembeli.trim() ? { namaPembeli: namaPembeli.trim() } : {}),
        noHpPembeli: noHp.trim() || null,
      },
      {
        onSuccess: (t) => {
          setHasil(t);
          setCart(new Map());
          if (isMd) setPanelStep('berhasil');
          else setSearchParams({ langkah: 'berhasil' }, { replace: true });
        },
        onError: (err: unknown) =>
          setFormError(
            err instanceof ApiError ? err.message : 'Gagal menyimpan transaksi. Coba lagi.',
          ),
      },
    );
  }

  function resetPembayaran() {
    setHasil(null);
    setUang('');
    setNamaPembeli('');
    setNoHp('');
    setNamaError(null);
    setFormError(null);
  }

  function transaksiBaru() {
    resetPembayaran();
    setPanelStep('keranjang');
    if (!isMd) setSearchParams({}, { replace: true });
  }

  const products = paged.data?.data ?? [];

  // Daftar kategori dasar (produk aktif, tidak terpengaruh saat salah satu kategori dipilih).
  const { data: baseCategories = [] } = useProductCategories({ status: 'AKTIF' });
  const kategoriList = useMemo(() => {
    const termuat = paged.data?.data ?? [];
    return gabungKategori(baseCategories, daftarKategori(termuat.map((p) => p.kategori)));
  }, [baseCategories, paged.data]);

  const catatanHabis = jumlahHabis > 0 && (
    <p className="text-xs text-muted">
      {jumlahHabis} produk stok habis tidak ditampilkan. Tambah stoknya di Katalog.
    </p>
  );

  /* ── Langkah mobile setelah pilih produk ── */
  if (langkah === 'keranjang' && cart.size > 0) {
    return (
      <KeranjangStep
        cart={cartItems}
        uang={uang}
        onUang={setUang}
        onQty={setQty}
        onBack={kembali}
        onLanjut={() => keLangkah('konfirmasi')}
      />
    );
  }
  if (langkah === 'konfirmasi' && cart.size > 0) {
    return (
      <KonfirmasiStep
        cart={cartItems}
        uang={uang}
        namaPembeli={namaPembeli}
        noHp={noHp}
        onNama={(v) => {
          setNamaPembeli(v);
          if (namaError && v.trim()) setNamaError(null);
        }}
        onNoHp={setNoHp}
        namaError={namaError}
        formError={formError}
        busy={create.isPending}
        onBack={kembali}
        onSimpan={simpanTransaksi}
      />
    );
  }
  if (langkah === 'berhasil' && hasil) {
    return (
      <BerhasilStep
        transaksi={hasil}
        onTransaksiBaru={transaksiBaru}
        onBeranda={() => navigate('/')}
      />
    );
  }

  return (
    <div className={cn('flex flex-col', !isMd && cartCount > 0 && 'pb-[74px]')}>
      <div className="flex flex-1 flex-col gap-2.5 md:flex-row md:items-start md:gap-5 xl:gap-6">
        {/* Panel kiri: produk (pen Grup Pilih Produk gap 10) */}
        <div className="flex min-w-0 flex-1 flex-col gap-2.5 md:gap-3">
          <ScreenHeader
            eyebrow="TRANSAKSI"
            title="Transaksi Baru"
            info={formatTanggalPanjang(new Date())}
          />
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Cari nama atau kategori produk"
          />

          {/* Filter kategori (pen Filter Kategori): chip 44 gap 8, satu baris geser */}
          <div
            role="group"
            aria-label="Filter kategori"
            className="chip-scroller -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
          >
            <ChipFilter active={katAktif === 'SEMUA'} onClick={() => setKatAktif('SEMUA')}>
              Semua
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

          {isLoading && (
            <div
              className="flex flex-col gap-2 md:grid md:grid-cols-1 md:gap-3 lg:grid-cols-2"
              aria-busy="true"
            >
              {Array.from({ length: 6 }, (_, i) => (
                <div
                  key={i}
                  className="h-14 animate-pulse rounded-[14px] bg-surface md:h-[88px] md:rounded-[16px]"
                />
              ))}
            </div>
          )}

          {isError && (
            <Card variant="warning" className="items-start">
              <p className="text-sm font-semibold text-warning">Gagal memuat produk.</p>
              <Button
                variant="secondary"
                className="mt-1 h-10 px-4 text-xs"
                onClick={() => refetch()}
              >
                Coba lagi
              </Button>
            </Card>
          )}

          {!isLoading && !isError && products.length === 0 && (
            <div className="flex flex-col items-center gap-3 px-5 py-12 text-center">
              <div className="flex size-[72px] items-center justify-center rounded-full bg-surface-muted">
                <Package className="size-[30px] text-primary-soft" aria-hidden="true" />
              </div>
              <p className="text-lg font-semibold text-primary">
                {debounced || katAktif !== 'SEMUA'
                  ? 'Produk tidak ditemukan'
                  : 'Belum ada produk siap dijual'}
              </p>
              <p className="max-w-[280px] text-[13px] leading-normal text-muted">
                {debounced || katAktif !== 'SEMUA'
                  ? 'Coba kata lain atau pilih kategori lain.'
                  : 'Tambahkan produk atau isi stoknya di Katalog supaya bisa dipilih di sini.'}
              </p>
              {catatanHabis}
            </div>
          )}

          {!isLoading && !isError && products.length > 0 && (
            <>
              {/* Baris Label Daftar (pen): "Siap dijual" 12.5/500 · jumlah 12 */}
              <div className="flex flex-col gap-0.5">
                <div className="flex min-h-[18px] items-center justify-between">
                  <span className="text-[12.5px] font-medium text-muted">Siap dijual</span>
                  <span className="text-xs text-muted">{totalProducts} produk</span>
                </div>
                {catatanHabis}
              </div>
              <div
                className={cn(
                  'transition-opacity duration-150 ease-out',
                  paged.isPlaceholderData && 'opacity-60',
                )}
              >
                {isMd ? (
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    {products.map((p) => (
                      <ProductTile
                        key={p.id}
                        product={p}
                        qty={cart.get(p.id)?.qty ?? 0}
                        onChange={setQty}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {products.map((p) => (
                      <ProductRow
                        key={p.id}
                        product={p}
                        qty={cart.get(p.id)?.qty ?? 0}
                        onChange={setQty}
                      />
                    ))}
                  </div>
                )}
              </div>
              <Pagination
                className="pt-1"
                page={page}
                totalPages={paged.data?.pagination.totalPages ?? 1}
                total={totalProducts}
                pageSize={pageSize}
                onPage={setPage}
                itemLabel="produk"
                busy={paged.isPlaceholderData}
              />
            </>
          )}
        </div>

        {/* Panel kanan md+: checkout di tempat, menempel setinggi layar (isi bergulir sendiri). */}
        {isMd && (
          <aside
            aria-label="Panel checkout"
            className="sticky top-6 flex h-[calc(100dvh-48px)] w-[320px] shrink-0 flex-col overflow-hidden rounded-[20px] border border-line-soft bg-surface lg:w-[360px] xl:w-[400px]"
          >
            {panelStep === 'berhasil' && hasil ? (
              <BerhasilStep
                layout="panel"
                transaksi={hasil}
                onTransaksiBaru={transaksiBaru}
                onBeranda={() => navigate('/')}
                onLihatDetail={() => navigate(`/riwayat?trx=${hasil.id}`)}
              />
            ) : panelStep === 'konfirmasi' && cart.size > 0 ? (
              <KonfirmasiStep
                layout="panel"
                cart={cartItems}
                uang={uang}
                namaPembeli={namaPembeli}
                noHp={noHp}
                onNama={(v) => {
                  setNamaPembeli(v);
                  if (namaError && v.trim()) setNamaError(null);
                }}
                onNoHp={setNoHp}
                namaError={namaError}
                formError={formError}
                busy={create.isPending}
                onBack={() => setPanelStep('keranjang')}
                onSimpan={simpanTransaksi}
              />
            ) : (
              <KeranjangStep
                layout="panel"
                cart={cartItems}
                uang={uang}
                onUang={setUang}
                onQty={setQty}
                onClear={() => setCart(new Map())}
                onLanjut={() => setPanelStep('konfirmasi')}
              />
            )}
          </aside>
        )}
      </div>

      {/* Bar Keranjang (pen G49pEA): surface + garis atas line-soft, p[12,20,14,20], di atas bottom nav */}
      {!isMd && cartCount > 0 && (
        <div
          style={keranjangBarStyle}
          className="fixed inset-x-0 bottom-[calc(63px+max(25px,env(safe-area-inset-bottom)))] z-30 border-t border-line-soft bg-surface px-5 pb-3.5 pt-3 md:hidden">
          <div className="mx-auto flex w-full max-w-[430px] items-center justify-between gap-2.5">
            <div className="flex min-w-0 flex-col gap-px">
              <span className="text-xs text-muted">{ringkasItem(cartItems)}</span>
              <span className="text-xl font-bold leading-tight tabular-nums text-primary">
                {formatRupiah(cartTotal)}
              </span>
            </div>
            <Button
              aria-label="Buka keranjang"
              className="shrink-0 ps-5 pe-5"
              onClick={() => keLangkah('keranjang')}
            >
              <ShoppingBasket className="size-4" aria-hidden="true" />
              Keranjang
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
