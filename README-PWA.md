# PWA Kendi's Market

Paket ini bikin website Kendi jadi PWA: bisa di-install di HP kayak
aplikasi, buka fullscreen tanpa address bar, dan tetap bisa dibuka pas
sinyal lemah. Tanpa dependensi baru, tanpa ubah backend.

## Isi paket

| File | Tujuan |
| --- | --- |
| `frontend/public/manifest.webmanifest` | Identitas aplikasi (nama, ikon, warna, tampilan standalone) |
| `frontend/public/sw.js` | Service worker: cache app shell + gambar, API tidak di-cache |
| `frontend/public/icons/icon-192.png` | Ikon 192x192 |
| `frontend/public/icons/icon-512.png` | Ikon 512x512 |
| `frontend/public/icons/icon-maskable-512.png` | Ikon maskable 512x512 (zona aman) |
| `frontend/public/icons/apple-touch-icon.png` | Ikon iPhone/iPad 180x180 |
| `frontend/index.html` | Versi baru: tambah link manifest + meta Apple (ganti file lama) |
| `frontend/src/lib/pwa.ts` | Registrasi service worker (baru) |
| `frontend/src/main.tsx` | Versi baru: panggil registrasi SW (ganti file lama) |

Ikonnya kendi hijau tua di atas hijau muda, sesuai token warna
aplikasi (`--color-bg #e3eed4`, `--color-primary #0f2a1d`).

## Cara pasang (di VPS visions)

Salin isi folder `frontend/` di paket ini ke
`/home/ubuntu/sembako-kendi-app/frontend/`, menimpa file yang sama
namanya. File lain di repo tidak disentuh. Lalu build ulang:

```
cd /home/ubuntu/sembako-kendi-app/frontend
npm run build
```

Tidak perlu restart backend dan tidak perlu ubah Caddy: file-file
`public/` ikut ke-copy ke `dist/` saat build, dan Caddy menyajikan
`dist/` seperti biasa. Service worker butuh HTTPS, dan domain
`kendi.sinvision.my.id` sudah HTTPS.

## Cara verifikasi

Di VPS, setelah build:

```
curl -s -o /dev/null -w "%{http_code}\n" https://kendi.sinvision.my.id/manifest.webmanifest
curl -s -o /dev/null -w "%{http_code}\n" https://kendi.sinvision.my.id/sw.js
```

Keduanya harus `200`.

Di HP Android (Chrome):

1. Buka `https://kendi.sinvision.my.id/`, login seperti biasa.
2. Muncul banner/tawaran **"Install aplikasi"** (atau lewat menu
   titik tiga > "Tambahkan ke Layar utama" / "Install app").
3. Ikon Kendi muncul di layar utama. Buka dari ikon itu: tampilannya
   fullscreen tanpa address bar.

Di iPhone (Safari): tombol Share > "Add to Home Screen".

Tes offline: buka aplikasi dari ikon, matikan data/Wi-Fi sebentar,
lalu buka lagi. Halaman yang sudah pernah dibuka tetap tampil;
data produk/transaksi tetap butuh internet karena API tidak di-cache.

## Catatan

- Kalau service worker (`sw.js`) diubah di kemudian hari, naikkan
  nama cache-nya (`kendi-v1` jadi `kendi-v2`) supaya cache lama
  dibersihkan otomatis.
- Kalau aplikasi terasa nyangkut di versi lama setelah deploy baru,
  tutup semua tab Kendi lalu buka lagi, atau di Chrome HP:
  Settings > Site settings > kendi.sinvision.my.id > Clear & reset.
- Push notification belum termasuk di paket ini. Kalau nanti mau ada
  notifikasi (misal stok menipis), itu tahap berikutnya.
