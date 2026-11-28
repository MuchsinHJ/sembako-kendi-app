import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { mockViewport, renderWithProviders } from '../../test/helpers';
import { HomePage } from './HomePage';

function renderHome() {
  return renderWithProviders(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<HomePage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('Beranda', () => {
  it('menampilkan omzet, metrik, penitip, stok menipis & kartu laporan', async () => {
    renderHome();

    expect(await screen.findByText('Total Penjualan Hari Ini')).toBeInTheDocument();
    expect(screen.getByText('Perkiraan Untung')).toBeInTheDocument();
    expect(screen.getByText('Total Utang Aktif')).toBeInTheDocument();
    expect(screen.getByText('Uang untuk Penitip')).toBeInTheDocument();

    expect(screen.getByText('Stok Menipis')).toBeInTheDocument();
    expect(screen.getByText('Gula Pasir 1kg')).toBeInTheDocument();

    // Tiga kartu laporan terpisah (Penjualan, Titip Jual, Utang).
    expect(screen.getByRole('link', { name: /Laporan Penjualan/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Laporan Titip Jual/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Laporan Utang/ })).toHaveAttribute('href', '/laporan/utang');
    expect(screen.getByText('Beranda')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keluar' })).toBeInTheDocument();
  });

  it('tautan laporan, penitip & utang menavigasi', async () => {
    renderHome();
    await screen.findByText('Total Penjualan Hari Ini');
    expect(screen.getByRole('link', { name: /Laporan Titip Jual/ })).toHaveAttribute(
      'href',
      '/laporan/konsinyasi',
    );
    expect(screen.getByRole('link', { name: /Uang untuk Penitip/ })).toHaveAttribute('href', '/penitip');
  });
});

describe('Beranda md+', () => {
  let restore: () => void;
  beforeEach(() => {
    restore = mockViewport(1280);
  });
  afterEach(() => restore());

  it('4 kartu metrik + transaksi terbaru + stok menipis + pintasan laporan', async () => {
    renderHome();
    expect(await screen.findByText('Total penjualan hari ini')).toBeInTheDocument();
    expect(screen.getByText('Perkiraan untung')).toBeInTheDocument();
    expect(screen.getByText('Total utang aktif')).toBeInTheDocument();
    expect(screen.getByText('Uang untuk penitip')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Stok menipis' })).toHaveTextContent('Gula Pasir 1kg');
    const terbaru = screen.getByRole('region', { name: 'Transaksi terbaru' });
    expect(await within(terbaru).findAllByRole('link', { name: /TRX-/ })).not.toHaveLength(0);
    expect(screen.getByRole('link', { name: /Laporan Titip Jual/ })).toBeInTheDocument();
    // Logout hanya di sidebar pada md+.
    expect(screen.queryByRole('button', { name: 'Keluar' })).not.toBeInTheDocument();
  });
});