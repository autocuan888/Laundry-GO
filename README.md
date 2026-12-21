# Laundry Ops

Aplikasi operasional laundry: login karyawan, order per gerai, status cucian, pembayaran bertahap, pelanggan dan loyalitas, laporan harian dan bulanan, tutup kas, stok bahan, absensi, gaji dan komisi, ekspor CSV, serta halaman publik `/cek` untuk pelanggan.

## Pasang online
1. Unggah semua isi folder ini ke repositori GitHub (termasuk folder `app`, `components`, `lib`, `db`, `public`).
2. Neon: project `laundry-ops` sudah berisi tabel sesuai `db/schema.sql`.
3. Vercel: Import repositori, isi Environment Variables `DATABASE_URL` (alamat pooled dari Neon) dan `AUTH_SECRET` (teks acak 32+ karakter), lalu Deploy.
4. Buka `/api/health` untuk memeriksa koneksi, lalu buat akun pemilik di halaman login.

## Fitur
Label dan nota dengan QR, antar-jemput per zona, komplain dan ganti rugi, paket langganan, rating, foto bukti (disimpan di Neon).

## Belum ada
Login Google/Apple/Facebook, pengingat WhatsApp otomatis, hapus foto.

Jangan menyimpan `DATABASE_URL` atau `AUTH_SECRET` di kode atau repositori.
