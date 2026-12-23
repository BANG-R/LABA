# Hasil pemeriksaan versi lokal

- Build produksi Next.js berhasil; pemeriksaan TypeScript berhasil.
- Tujuh pengujian domain dan integrasi database berhasil melalui `npm test`.
- Browser: dashboard, penjualan dua produk dengan diskon, uang diterima/kembalian, pengurangan stok, detail struk, refund, tambah produk, stok masuk, pengeluaran, ekspor CSV, pengaturan jenis usaha, dan tampilan ponsel diperiksa.
- Pengujian browser menggunakan database sementara; data awal pengguna tidak diisi transaksi uji.
- Origin asing ditolak pada operasi POST.

## Cara mulai belajar

1. Buka `README.md`.
2. Baca `docs/ALUR-KODE.md` untuk alur permintaan dan data.
3. Jalankan `JALANKAN-LABA.cmd`, lalu buka http://127.0.0.1:3000.
4. Praktikkan contoh di `docs/PRESENTASI.md`.
5. Jalankan `npm test` untuk melihat pemeriksaan perhitungan dan database.

## Tahap berikutnya

Hubungkan Supabase dan login sesuai `docs/SUPABASE.md`. Mode lokal saat ini belum memakai autentikasi, isolasi beberapa usaha, AI eksternal, resep bahan, atau pembayaran otomatis.
