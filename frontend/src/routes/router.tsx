import { createBrowserRouter } from 'react-router-dom';
import { RequireAuth } from '@/components/RequireAuth';
import { AppShell } from '@/components/AppShell';
import { LoginPage } from '@/features/auth/LoginPage';
import { PATHS } from './paths';

/**
 * Router (SDD FE §4.1–4.3). Route privat: RequireAuth → AppShell → layar.
 *
 * Layar dimuat per route (`lazy`) supaya bundle awal kecil: Login + shell langsung,
 * tiap modul (katalog, POS, laporan, penitip) diunduh saat pertama dibuka.
 * Navigasi menunggu chunk selesai, jadi tidak ada layar kosong di dalam shell.
 */
export const router = createBrowserRouter([
  { path: PATHS.login, element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            path: PATHS.home,
            lazy: async () => ({
              Component: (await import('@/features/dashboard/HomePage')).HomePage,
            }),
          },
          {
            path: PATHS.products,
            lazy: async () => ({
              Component: (await import('@/features/products/KatalogPage')).KatalogPage,
            }),
          },
          {
            path: PATHS.productDetail,
            lazy: async () => ({
              Component: (await import('@/features/products/DetailProdukPage')).DetailProdukPage,
            }),
          },
          {
            path: PATHS.pos,
            lazy: async () => ({
              Component: (await import('@/features/transactions/components/PosPage')).PosPage,
            }),
          },
          {
            path: PATHS.debts,
            lazy: async () => ({
              Component: (await import('@/features/transactions/components/DebtsPage')).DebtsPage,
            }),
          },
          {
            path: PATHS.history,
            lazy: async () => ({
              Component: (await import('@/features/transactions/components/RiwayatPage'))
                .RiwayatPage,
            }),
          },
          {
            path: PATHS.consignors,
            lazy: async () => ({
              Component: (await import('@/features/consignors/components/DaftarPenitipPage'))
                .DaftarPenitipPage,
            }),
          },
          {
            path: PATHS.consignorDetail,
            lazy: async () => ({
              Component: (await import('@/features/consignors/components/DetailPenitipPage'))
                .DetailPenitipPage,
            }),
          },
          {
            path: PATHS.reportSales,
            lazy: async () => ({
              Component: (await import('@/features/reports/components/LaporanPenjualanPage'))
                .LaporanPenjualanPage,
            }),
          },
          {
            path: PATHS.reportDebts,
            lazy: async () => ({
              Component: (await import('@/features/reports/components/LaporanUtangPage'))
                .LaporanUtangPage,
            }),
          },
          {
            path: PATHS.reportConsignment,
            lazy: async () => ({
              Component: (await import('@/features/reports/components/LaporanKonsinyasiPage'))
                .LaporanKonsinyasiPage,
            }),
          },
        ],
      },
    ],
  },
]);
