# Laundry Ops

Aplikasi operasional laundry: login karyawan, order per gerai, status cucian, pembayaran bertahap, pembatalan dengan alasan, dan halaman publik `/cek` untuk pelanggan.

## Pasang online (uji coba)

1. **GitHub**: unggah semua isi folder ini ke repositori Anda (bukan ZIP-nya, tetapi isinya, termasuk folder `app`, `lib`, `db`).
2. **Neon**: database `laundry-ops` sudah dibuat beserta tabelnya. Salin connection string dari Neon Console > project `laundry-ops` > Connect.
3. **Vercel**: Add New > Project > Import repositori ini. Sebelum menekan Deploy, buka Environment Variables dan isi:
   - `DATABASE_URL` = connection string dari Neon
   - `AUTH_SECRET` = teks acak minimal 32 karakter (buat dengan generator password)
4. Tekan **Deploy**, lalu buka alamat `.vercel.app` yang diberikan.
5. Pertama kali dibuka, aplikasi meminta Anda membuat **akun pemilik**. Setelah itu tambahkan karyawan di bagian Pengguna.

## Yang sudah ada

Login dengan password terenkripsi, peran Pemilik, Admin Gerai, dan Karyawan, dua gerai, order dengan label rak berwarna, pembayaran DP dan pelunasan, pembatalan oleh admin, serta `/cek` (nomor order + 4 digit WhatsApp).

## Belum dipindahkan dari prototipe

Pelanggan dan loyalitas, stok, absensi dan gaji, antar-jemput, laporan, tutup kas, komplain, paket langganan, foto bukti, QR, ekspor CSV. Dikerjakan bertahap.

## Catatan keamanan

Jangan menyimpan `DATABASE_URL` atau `AUTH_SECRET` di dalam kode atau repositori. Isi hanya lewat Environment Variables di Vercel.
