# PostgreSQL Supabase dan Vercel

## Alur kode

Browser mengirim permintaan ke `src/app/api/route.ts`. Route menunggu service async
di `src/server/pos-service.ts`. Service menjalankan perhitungan domain yang sama,
kemudian memilih database melalui `src/server/database.ts`.

- Ada `DATABASE_URL`: pakai PostgreSQL melalui driver `pg`.
- Tanpa URL di komputer lokal: pakai SQLite melalui `src/server/sqlite.ts`.
- Tanpa URL di Vercel: hentikan permintaan dengan pesan konfigurasi, jangan membuat
  database sementara di `/tmp`.

Semua penulisan memakai transaksi. PostgreSQL memakai advisory lock untuk menjaga
idempotensi, stok, dan refund pada versi satu usaha ini. Pembacaan laporan memakai
snapshot transaksi agar produk dan penjualan konsisten. Nilai uang tetap integer rupiah.

## Konfigurasi

Simpan `DATABASE_URL` hanya di `.env.local` dan environment Vercel server. Jangan
memberi awalan `NEXT_PUBLIC_`. Sertifikat CA dari Supabase Database > Settings >
SSL Configuration dimasukkan ke `DATABASE_SSL_CA`, sebagai PEM atau string dengan
newline yang di-escape. Verifikasi sertifikat dan hostname tetap aktif.

Untuk serverless, gunakan endpoint pooler yang diberikan panel Connect Supabase
apabila direct connection tidak dapat dijangkau dari Vercel. Salin host, port, dan
username persis dari panel. Jangan menebak region atau mengubah password ke chat.

## Persiapan database

1. `npm run db:migrate` membuat skema privat `laba` dan tabel, tanpa menghapus data.
2. Jika database cloud masih kosong, `npm run db:import-local` menyalin data lokal
   dalam satu transaksi. Perintah menolak database cloud yang sudah berisi data.
   File SQLite lokal tetap utuh.
3. Pasang `DATABASE_URL` dan `DATABASE_SSL_CA` pada environment Production dan Preview.
4. Jalankan `npm test` dan `npm run build`.
5. Jalankan `vercel deploy`, periksa endpoint `/api`, lalu `vercel deploy --prod`.

Tabel sengaja memakai skema privat yang tidak memberi akses kepada role `anon`
dan `authenticated` melalui Data API. Aplikasi mengakses database dari server.
Migrasi tidak dijalankan otomatis setiap request atau build.

## Batas versi

Ini masih aplikasi satu usaha. Perbaikan penyimpanan PostgreSQL belum menambahkan
login Supabase Auth, pemisahan beberapa usaha, atau fitur AI/foto nota. Jangan
menganggap skema privat sebagai pengganti autentikasi endpoint aplikasi.
