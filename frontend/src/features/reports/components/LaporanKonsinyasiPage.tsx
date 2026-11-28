import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Info } from 'lucide-react';
import { useConsignmentReport } from '../api';
import { PeriodFilter } from './shared';
import { useClientPage, useDefaultMonthRange } from '../utils';
import { Badge } from '@/components/Badge';
import { Pagination } from '@/components/Pagination';
import { MQ } from '@/lib/breakpoints';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { usePageSize } from '@/lib/usePageSize';
import { DataTable, ReportTabs, ReportWideHeader, StatCard, Td, WideCard } from './wide';
import type { ReportRange } from '../types';
import type { ConsignmentReport } from '@/features/consignors/types';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ScreenHeader } from '@/components/ScreenHeader';
import { formatRupiah } from '@/lib/money';
import { cn } from '@/lib/cn';

function Metrik({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-px">
      <span className="text-[10px] text-muted">{label}</span>
      <span className="truncate text-xs font-semibold tabular-nums text-primary-soft">{value}</span>
    </div>
  );
}

const KOSONG: ConsignmentReport['consignors'] = [];

function warnaSaldo(saldo: number) {
  return saldo < 0 ? 'text-danger' : saldo === 0 ? 'text-muted' : 'text-primary';
}

const CATATAN =
  '"Belum disetor" dihitung sejak awal, bukan hanya pada tanggal yang dipilih. Laporan titip jual tidak bisa diunduh. Semua penitip ikut tampil, termasuk yang tidak aktif.';

/** Laporan Titip Jual md+ (canvas kSUlr / EzMWg): ringkasan sebaris + tabel per penitip berpaginasi. */
function KonsinyasiWide({
  range,
  setRange,
  defaultRange,
  data,
  isLoading,
  isError,
  onRetry,
}: {
  range: ReportRange;
  setRange: (r: ReportRange) => void;
  defaultRange: ReportRange;
  data: ConsignmentReport | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const pageSize = usePageSize();
  const tabel = useClientPage(data?.consignors ?? KOSONG, pageSize);
  return (
    <div className="flex flex-col gap-4">
      <ReportWideHeader
        title="Laporan Titip Jual"
        subtitle="Penjualan barang titipan dan uang yang harus diberikan ke tiap penitip"
        range={range}
        onRange={setRange}
        defaultRange={defaultRange}
      />
      {isLoading && (
        <div className="grid grid-cols-3 gap-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className={cn(
                'h-[100px] animate-pulse rounded-[18px]',
                i === 0 ? 'bg-primary/10' : 'bg-surface',
              )}
            />
          ))}
        </div>
      )}
      {isError && (
        <Card variant="warning" className="items-start">
          <p className="text-sm font-semibold text-warning">Gagal memuat laporan titip jual.</p>
          <Button variant="secondary" className="mt-1 h-10 px-4 text-xs" onClick={onRetry}>
            Coba lagi
          </Button>
        </Card>
      )}
      {data && (
        <>
          <div className="grid grid-cols-3 gap-3">
            <StatCard
              tone="dark"
              label="Uang untuk penitip"
              value={formatRupiah(data.totalModalPeriode)}
              hint="Dari barang titipan yang terjual"
            />
            <StatCard
              label="Sudah disetor"
              value={formatRupiah(data.totalDisetorPeriode)}
              hint="Diberikan ke penitip pada tanggal ini"
            />
            <StatCard
              label="Belum disetor (sejak awal)"
              value={formatRupiah(data.totalSaldoAkhir)}
              hint="Dari seluruh riwayat"
            />
          </div>
          <WideCard title="Per penitip" aside={`${data.consignors.length} penitip`}>
            {data.consignors.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-muted">Belum ada penitip.</p>
            ) : (
              <>
                <DataTable
                  minWidth={640}
                  head={[
                    { label: 'Penitip' },
                    { label: 'Penjualan', align: 'right' },
                    { label: 'Uang untuk penitip', align: 'right' },
                    { label: 'Sudah disetor', align: 'right' },
                    { label: 'Belum disetor', align: 'right' },
                  ]}
                >
                  {tabel.rows.map((c) => {
                    const saldo = Number(c.saldoAkhir);
                    return (
                      <tr
                        key={c.consignorId}
                        className="transition-colors duration-150 ease-out hover:bg-surface-muted/60"
                      >
                        <Td>
                          <span className="flex items-center gap-2">
                            <Link
                              to={`/penitip/${c.consignorId}`}
                              className="truncate font-semibold hover:underline"
                            >
                              {c.nama}
                            </Link>
                            {c.status === 'NONAKTIF' && (
                              <Badge variant="netral" label="Tidak aktif" dot={false} />
                            )}
                          </span>
                        </Td>
                        <Td right>{formatRupiah(c.terjualPeriode)}</Td>
                        <Td right>{formatRupiah(c.modalPeriode)}</Td>
                        <Td right>{formatRupiah(c.disetorPeriode)}</Td>
                        <Td right className={cn('font-bold', warnaSaldo(saldo))}>
                          {formatRupiah(c.saldoAkhir)}
                        </Td>
                      </tr>
                    );
                  })}
                </DataTable>
                <Pagination
                  page={tabel.page}
                  totalPages={tabel.totalPages}
                  total={data.consignors.length}
                  pageSize={pageSize}
                  onPage={tabel.setPage}
                  itemLabel="penitip"
                />
              </>
            )}
          </WideCard>
          <div className="flex items-center gap-2 rounded-[12px] bg-surface-muted px-3 py-2.5">
            <Info className="size-4 shrink-0 text-muted" aria-hidden="true" />
            <p className="text-[12.5px] text-muted">{CATATAN}</p>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Laporan Titip Jual (pen t2Nfa) — uang milik penitip, per penitip, TANPA unduh (SDD §5.8).
 * Terpisah dari Laporan Penjualan: yang ini untuk menghitung setoran, bukan untung toko.
 */
export function LaporanKonsinyasiPage() {
  const navigate = useNavigate();
  const isMd = useMediaQuery(MQ.md);
  const defaultRange = useDefaultMonthRange();
  const [range, setRange] = useState(defaultRange);
  const { data, isLoading, isError, refetch } = useConsignmentReport(range);
  const pageSize = usePageSize();
  const daftar = useClientPage(data?.consignors ?? KOSONG, pageSize);
  if (isMd) {
    return (
      <KonsinyasiWide
        range={range}
        setRange={setRange}
        defaultRange={defaultRange}
        data={data}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <ScreenHeader
        onBack={() => navigate('/')}
        title="Laporan Titip Jual"
        titleClassName="text-[21px]"
        subtitle="Uang barang titipan per penitip"
      />
      <ReportTabs compact />

      <PeriodFilter range={range} onChange={setRange} defaultRange={defaultRange} compact />
      <p className="text-[11px] text-muted">
        &ldquo;Belum disetor&rdquo; dihitung sejak awal, bukan hanya pada tanggal yang dipilih.
      </p>

      {isLoading && (
        <div className="flex flex-col gap-2" aria-busy="true">
          <div className="h-[84px] animate-pulse rounded-[16px] bg-primary/10" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[92px] animate-pulse rounded-[14px] bg-surface" />
          ))}
        </div>
      )}

      {isError && (
        <Card variant="warning" className="items-start">
          <p className="text-sm font-semibold text-warning">Gagal memuat laporan titip jual.</p>
          <Button variant="secondary" className="mt-1 h-10 px-4 text-xs" onClick={() => refetch()}>
            Coba lagi
          </Button>
        </Card>
      )}

      {data && (
        <>
          {/* Ringkasan (pen): primary r16 p[12,14] gap2 */}
          <div className="flex flex-col gap-0.5 rounded-[16px] bg-primary px-3.5 py-3">
            <span className="text-[11.5px] text-accent-soft">Uang untuk penitip (tanggal ini)</span>
            <span className="text-2xl font-bold leading-tight tabular-nums text-bg">
              {formatRupiah(data.totalModalPeriode)}
            </span>
            <span className="text-[11px] text-accent-soft">
              Sudah disetor {formatRupiah(data.totalDisetorPeriode)} · belum disetor sejak awal{' '}
              {formatRupiah(data.totalSaldoAkhir)}
            </span>
          </div>

          {/* Daftar per penitip (pen Baris Laporan): surface r14 p12 gap8, berpaginasi klien */}
          <div className="flex flex-col gap-2">
            {data.consignors.length === 0 && (
              <p className="rounded-[14px] bg-surface p-4 text-center text-xs text-muted">
                Belum ada penitip.
              </p>
            )}
            {daftar.rows.map((c) => {
              const saldo = Number(c.saldoAkhir);
              return (
                <Link
                  key={c.consignorId}
                  to={`/penitip/${c.consignorId}`}
                  className="press-scale flex flex-col gap-2 rounded-[14px] border border-line-soft bg-surface p-3 transition-colors duration-150 ease-out hover:bg-surface-muted"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-col gap-px">
                      <span className="truncate text-[13.5px] font-semibold text-primary">
                        {c.nama}
                      </span>
                      <span className="text-[11px] text-muted">
                        {c.status === 'NONAKTIF' ? 'Penitip tidak aktif' : 'Penitip aktif'}
                      </span>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-px">
                      <span className="text-[10px] text-muted">Belum disetor</span>
                      <span className={cn('text-sm font-bold tabular-nums', warnaSaldo(saldo))}>
                        {formatRupiah(c.saldoAkhir)}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Metrik label="Penjualan" value={formatRupiah(c.terjualPeriode)} />
                    <Metrik label="Untuk penitip" value={formatRupiah(c.modalPeriode)} />
                    <Metrik label="Sudah disetor" value={formatRupiah(c.disetorPeriode)} />
                  </div>
                </Link>
              );
            })}
            <Pagination
              className="pt-1"
              page={daftar.page}
              totalPages={daftar.totalPages}
              total={data.consignors.length}
              pageSize={pageSize}
              onPage={daftar.setPage}
              itemLabel="penitip"
            />
          </div>

          {/* Catatan Tanpa Unduh (pen): surface-muted r12 p8 */}
          <div className="flex items-center gap-2 rounded-[12px] bg-surface-muted p-2">
            <Info className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
            <p className="text-[11px] text-muted">
              Laporan titip jual tidak bisa diunduh. Semua penitip ikut tampil, termasuk yang
              tidak aktif.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
