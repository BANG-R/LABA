# Panduan presentasi 5–7 menit

1. Jelaskan masalah: pemilik usaha perlu transaksi, stok dan laporan yang saling terhubung.
2. Tunjukkan folder: components adalah layar, domain adalah perhitungan, server adalah penyimpanan, app/api adalah penghubung.
3. Buka Kasir, pilih dua Kaos Basic, diskon Rp8.000, tunai Rp200.000. Jelaskan total Rp190.000 dan kembalian Rp10.000.
4. Buka Riwayat: struk menyimpan harga saat transaksi. Buka Persediaan: stok berkurang dua unit.
5. Buka kode Checkout.tsx, ikuti execute di page.tsx menuju POST di api/route.ts. Lanjut command di pos-service.ts dan calculateSale di domain/sale.ts.
6. Jelaskan transaksi atomik: kalau penyimpanan gagal, seluruh perubahan dibatalkan. ID permintaan mencegah penjualan tercatat dua kali saat diulang.
7. Tunjukkan tests/sale.test.ts dan tests/integration.test.ts. Jalankan npm test.
8. Tunjukkan refund: status berubah, stok kembali, refund kedua ditolak.
9. Jelaskan batas saat ini: data lokal satu usaha; login, Supabase, AI dan pembayaran otomatis belum dihubungkan.

## Pertanyaan yang mungkin muncul

- Mengapa TypeScript? Bentuk data dapat diperiksa sebelum dijalankan.
- Mengapa SQLite sementara? Bisa dipelajari tanpa layanan eksternal; file tersimpan lokal.
- Mengapa tidak menghitung laba di layar saja? Browser dapat dimanipulasi; server menghitung ulang dari harga database.
- Apakah harga lama berubah saat katalog diedit? Tidak, item penjualan menyimpan snapshot.
- Apakah semua biaya masuk laba kotor? Tidak. Pengeluaran operasional dicatat terpisah.
- Apakah sudah AI? Insight saat ini berbasis aturan, belum memakai model bahasa.
