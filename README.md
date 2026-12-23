# LABA POS

Aplikasi Next.js + TypeScript untuk mempelajari alur POS retail, kuliner, dan jasa. Versi ini mendukung SQLite lokal dan PostgreSQL Supabase melalui DATABASE_URL. Lihat docs/VERCEL.md untuk konfigurasi cloud.

## Mulai

1. Pasang Node.js 24 LTS.
2. Buka terminal di folder ini.
3. Jalankan npm install lalu npm run dev.
4. Buka http://localhost:3000.

Database dibuat otomatis di data/laba.sqlite. Produk awal adalah contoh; riwayat penjualan mulai kosong. Data bertahan setelah browser ditutup.

## Yang sudah bisa dipakai secara lokal

Kasir dengan diskon, pembayaran manual dan kembalian; katalog produk/layanan; penyesuaian stok; struk dan refund; pengeluaran; laporan serta chart tujuh hari; ekspor CSV; pengaturan usaha.

## Urutan membaca kode

Baca docs/ALUR-KODE.md lalu src/domain/sale.ts, src/server/database.ts, src/server/pos-service.ts, src/app/api/route.ts, dan komponen UI.

## Pemeriksaan

npm test menjalankan aturan perhitungan. npm run build memeriksa kompilasi dan tipe.

## Batas versi

Mode lokal ini khusus pembelajaran satu usaha. Belum ada autentikasi dan isolasi beberapa usaha, integrasi Supabase, AI eksternal, resep bahan, pembayaran otomatis, mode offline atau subscription aktif. Jangan membuka server mode lokal ke internet. Perubahan jenis usaha mengubah profil; katalog tetap dapat menampung produk dan layanan.

Website pemasaran sebelumnya dikelola terpisah. Tidak ada perubahan ke hosting pemasaran dari proyek lokal ini.
