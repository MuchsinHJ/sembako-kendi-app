// Registrasi service worker PWA.
//
// Hanya di production build: di dev (vite) service worker bikin cache aneh
// dan mempersulit debug, jadi sengaja tidak didaftarkan di sana.
export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  if (!import.meta.env.PROD) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.error('[pwa] gagal registrasi service worker', error);
    });
  });
}
