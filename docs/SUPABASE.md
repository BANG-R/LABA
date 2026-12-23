# Tahap integrasi Supabase

Penyimpanan PostgreSQL Supabase kini tersedia melalui DATABASE_URL. Lihat docs/VERCEL.md. Langkah berikut menjelaskan pengembangan autentikasi dan pemisahan beberapa usaha yang belum diterapkan.

1. Buat proyek Supabase dan catat URL serta publishable key. Secret key hanya disimpan server.
2. Tambahkan tabel businesses, memberships dan outlets. Setiap produk, penjualan, stok dan pengeluaran harus membawa business_id.
3. Pindahkan skema SQLite di src/server/database.ts ke migrasi PostgreSQL: INTEGER ID menjadi bigint generated always as identity, waktu menjadi timestamptz, business_day menjadi date. Gunakan bilangan bulat rupiah untuk nilai uang.
4. Implementasikan login Supabase Auth dan peran pemilik/kasir. Identitas usaha harus diambil dari session dan membership, bukan dipercaya dari request browser.
5. Aktifkan RLS dan grants minimum pada semua tabel. Uji pengguna usaha A tidak dapat membaca atau menulis usaha B. Kasir tidak boleh mengubah modal atau refund tanpa izin.
6. Ganti implementasi service lokal dengan repository PostgreSQL. Operasi checkout harus menjadi transaksi database atau fungsi SQL tunggal, bukan beberapa panggilan REST terpisah. Tambahkan unique(business_id, request_key), penguncian stok, pemeriksaan idempotensi, dan audit log pengguna.
7. Uji transaksi bersamaan, rollback, refund ganda, izin pengguna, backup/restore, dan webhook pembayaran sebelum membuka akses internet.

AI dan Midtrans baru ditambahkan setelah autentikasi dan pemisahan usaha bekerja. Laba dihitung oleh sistem; model bahasa hanya menjelaskan data yang sudah dibatasi ke usaha pengguna.
