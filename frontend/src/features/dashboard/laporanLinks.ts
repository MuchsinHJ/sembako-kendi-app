import { ChartColumn, HandCoins, ReceiptText, type LucideIcon } from 'lucide-react';

/**
 * Pintasan laporan Beranda (mobile = 3 kartu bertumpuk, md+ = 3 kartu sebaris), teks sama.
 * Penjualan & Titip Jual sengaja terpisah: untung toko vs uang milik penitip.
 */
export const LAPORAN_LINKS: ReadonlyArray<{
  to: string;
  title: string;
  desc: string;
  icon: LucideIcon;
}> = [
  {
    to: '/laporan/penjualan',
    title: 'Laporan Penjualan',
    desc: 'Total penjualan, untung toko, dan produk terlaris',
    icon: ChartColumn,
  },
  {
    to: '/laporan/konsinyasi',
    title: 'Laporan Titip Jual',
    desc: 'Barang titipan yang terjual dan uang untuk penitip',
    icon: HandCoins,
  },
  {
    to: '/laporan/utang',
    title: 'Laporan Utang',
    desc: 'Utang pembeli dan cicilannya',
    icon: ReceiptText,
  },
];
