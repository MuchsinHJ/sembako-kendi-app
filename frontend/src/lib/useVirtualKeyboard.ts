import { useSyncExternalStore, type CSSProperties } from 'react';

/**
 * Deteksi keyboard virtual (mobile & tablet) berbasis `window.visualViewport`.
 *
 * - Chrome Android + `interactive-widget=resizes-content` (index.html): layout viewport
 *   ikut mengecil, jadi elemen `fixed` sudah berada di atas keyboard.
 * - iOS Safari (meta itu diabaikan): hanya visual viewport yang mengecil; overlay perlu
 *   diposisikan ulang memakai `offsetTop` + `height` dari state ini.
 *
 * Keyboard dianggap terbuka bila sebuah field teks sedang fokus DAN tinggi visual viewport
 * turun > 150px dari tinggi saat tidak ada field fokus (baseline). Satu store global untuk
 * seluruh aplikasi: listener dipasang sekali, field yang fokus di-scroll ke tengah sekali.
 *
 * Catatan: perilaku akhir perlu diverifikasi di perangkat nyata (iOS Safari & Chrome Android);
 * jsdom/emulator desktop tidak memunculkan keyboard virtual.
 */
export interface VirtualKeyboardState {
  open: boolean;
  /** Tinggi area terlihat (px) — dipakai sebagai tinggi overlay saat keyboard terbuka. */
  viewportHeight: number;
  /** Jarak visual viewport dari atas layout viewport (iOS menggulir halaman saat fokus). */
  offsetTop: number;
  /**
   * Jarak (px) tepi bawah visual viewport ke tepi bawah layout viewport = tinggi keyboard
   * yang menutupi elemen `fixed` bottom-0. 0 di Chrome Android (resizes-content sudah menaikkannya).
   */
  bottomInset: number;
}

const AMBANG_PX = 150;
const TUTUP: VirtualKeyboardState = { open: false, viewportHeight: 0, offsetTop: 0, bottomInset: 0 };

let state: VirtualKeyboardState = TUTUP;
let baseline = 0;
const listeners = new Set<() => void>();
let lepas: (() => void) | null = null;

function fieldTeks(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable || el instanceof HTMLTextAreaElement) return true;
  if (!(el instanceof HTMLInputElement)) return false;
  return !['button', 'checkbox', 'radio', 'file', 'range', 'submit', 'reset', 'color', 'image'].includes(
    el.type,
  );
}

function scrollFieldKeTengah() {
  const el = document.activeElement;
  if (!fieldTeks(el)) return;
  requestAnimationFrame(() => el.scrollIntoView({ block: 'center', inline: 'nearest' }));
}

function hitung() {
  const vv = window.visualViewport;
  if (!vv) return;
  const fokus = fieldTeks(document.activeElement);
  // Baseline diperbarui saat tidak ada field fokus (rotasi layar, toolbar browser).
  if (!fokus || baseline === 0) baseline = Math.max(window.innerHeight, vv.height);
  const open = fokus && baseline - vv.height > AMBANG_PX;
  const next: VirtualKeyboardState = open
    ? {
        open,
        viewportHeight: Math.round(vv.height),
        offsetTop: Math.round(vv.offsetTop),
        bottomInset: Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)),
      }
    : TUTUP;
  const berubah =
    next.open !== state.open ||
    next.viewportHeight !== state.viewportHeight ||
    next.offsetTop !== state.offsetTop ||
    next.bottomInset !== state.bottomInset;
  const baruTerbuka = next.open && !state.open;
  const tinggiBerubah = next.open && next.viewportHeight !== state.viewportHeight;
  if (!berubah) return;
  state = next;
  listeners.forEach((l) => l());
  // Setelah keyboard muncul (atau tingginya berubah), pastikan field terlihat di tengah.
  if (baruTerbuka || tinggiBerubah) scrollFieldKeTengah();
}

function pasang() {
  const vv = window.visualViewport;
  if (!vv) return () => {};
  baseline = Math.max(window.innerHeight, vv.height);
  const onFocusIn = () => {
    // Pindah antar field saat keyboard sudah terbuka: tidak ada resize, scroll langsung.
    if (state.open) scrollFieldKeTengah();
    // Keyboard butuh waktu untuk muncul; resize visualViewport akan memanggil hitung().
    setTimeout(hitung, 350);
  };
  const onFocusOut = () => setTimeout(hitung, 50);
  vv.addEventListener('resize', hitung);
  vv.addEventListener('scroll', hitung);
  window.addEventListener('resize', hitung);
  document.addEventListener('focusin', onFocusIn);
  document.addEventListener('focusout', onFocusOut);
  return () => {
    vv.removeEventListener('resize', hitung);
    vv.removeEventListener('scroll', hitung);
    window.removeEventListener('resize', hitung);
    document.removeEventListener('focusin', onFocusIn);
    document.removeEventListener('focusout', onFocusOut);
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!lepas && typeof window !== 'undefined') lepas = pasang();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && lepas) {
      lepas();
      lepas = null;
      state = TUTUP;
    }
  };
}

const getSnapshot = () => state;
const getServerSnapshot = () => TUTUP;

export function useVirtualKeyboard(): VirtualKeyboardState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * Gaya lapisan overlay (`fixed inset-0`) agar sheet/dialog berada di area terlihat di atas
 * keyboard: tinggi = visual viewport, mulai dari `offsetTop`. Tanpa keyboard → tidak ada gaya.
 * Panel di dalamnya memakai `max-h-[calc(100%-…)]` sehingga footer (tombol Simpan) tetap terlihat.
 */
export function useKeyboardOverlayStyle(): CSSProperties | undefined {
  const kb = useVirtualKeyboard();
  if (!kb.open) return undefined;
  return { top: kb.offsetTop, height: kb.viewportHeight, bottom: 'auto' };
}

/**
 * Gaya untuk elemen `fixed` yang menempel di bawah (footer checkout, bar keranjang): naik setinggi
 * keyboard sehingga tetap terlihat tepat di atasnya, bukan disembunyikan.
 */
export function useKeyboardBottomStyle(): CSSProperties | undefined {
  const kb = useVirtualKeyboard();
  return kb.open ? { bottom: kb.bottomInset } : undefined;
}
