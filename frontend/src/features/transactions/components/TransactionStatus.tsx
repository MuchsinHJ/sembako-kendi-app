import { Ban } from 'lucide-react';
import { Badge } from '@/components/Badge';
import { cn } from '@/lib/cn';
import { isDibatalkan, kodeTransaksi } from '../utils';
import type { Transaction } from '../types';

/** Penanda status transaksi bersama (Riwayat, Beranda). Lihat `KELAS_KARTU_BATAL` di utils. */
export function StatusBadge({ t }: { t: Pick<Transaction, 'statusTransaksi' | 'statusPembayaran'> }) {
  if (isDibatalkan(t)) return <Badge variant="batal" label="Dibatalkan" />;
  return t.statusPembayaran === 'LUNAS' ? (
    <Badge variant="lunas" label="Lunas" />
  ) : (
    <Badge variant="utang" label="Utang" />
  );
}

/** Kode transaksi; transaksi dibatalkan diawali ikon Ban (bentuk, bukan warna saja). */
export function KodeTransaksi({
  t,
  className,
}: {
  t: Pick<Transaction, 'id' | 'tanggal' | 'statusTransaksi'>;
  className?: string;
}) {
  const batal = isDibatalkan(t);
  return (
    <span
      className={cn(
        'flex min-w-0 items-center gap-1.5 truncate text-[13px] font-bold',
        batal ? 'text-muted' : 'text-primary',
        className,
      )}
    >
      {batal && <Ban className="size-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />}
      <span className="truncate">{kodeTransaksi(t)}</span>
    </span>
  );
}

/** Nominal transaksi; dibatalkan → dicoret + muted, dengan teks tersembunyi untuk pembaca layar. */
export function NominalTransaksi({
  t,
  children,
  className,
}: {
  t: Pick<Transaction, 'statusTransaksi'>;
  children: React.ReactNode;
  className?: string;
}) {
  const batal = isDibatalkan(t);
  return (
    <span
      className={cn(
        'font-bold tabular-nums',
        batal ? 'text-muted line-through decoration-muted/70' : 'text-primary',
        className,
      )}
    >
      {children}
      {batal && <span className="sr-only"> (dibatalkan, tidak dihitung)</span>}
    </span>
  );
}
