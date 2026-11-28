import { MQ } from './breakpoints';
import { useMediaQuery } from './useMediaQuery';

/** Ukuran halaman daftar utama: mobile 10 item, md+ 12 item (grid 2/3/4 kolom tetap penuh). */
export const PAGE_SIZE_MOBILE = 10;
export const PAGE_SIZE_WIDE = 12;

export function usePageSize(): number {
  return useMediaQuery(MQ.md) ? PAGE_SIZE_WIDE : PAGE_SIZE_MOBILE;
}
