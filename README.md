# LABA POS — Platform Multi-Usaha UMKM

Aplikasi POS **Next.js 16 + TypeScript** sesuai *Business Model Canvas (BMC) LABA Versi 3.0* untuk UMKM **retail, kuliner, dan jasa**.

## Fitur Utama

- **Multi-tenant POS Terisolasi:** Setiap pengguna yang mendaftar otomatis memiliki ruang POS, katalog, transaksi, stok, pengeluaran, dan riwayat pembelian sendiri.
- **Pilihan Paket Basic & Pro (Saweria):**
  - Setelah mendaftar, pengguna langsung diarahkan memilih **Basic (Gratis)** atau **Pro (Rp79.000/bulan)** / **Business (Rp199.000/bulan)** via tautan **Saweria**.
  - Mendukung konfirmasi pembayaran manual ke antrian verifikasi Admin Commander **dan** endpoint webhook otomatis `POST /api/saweria/webhook` (`SAWERIA_WEBHOOK_SECRET`).
- **Fitur Pro — Scan Foto Nota AI Otomatis:**
  - Unggah/foto nota supplier (atau klik *Coba dengan Nota Contoh*).
  - Server membaca nota via **Gemini Vision REST API** (`GEMINI_API_KEY` hanya di server, tidak pernah tampil di browser).
  - Dilengkapi **tabel koreksi**, **pencocokan produk otomatis**, **aturan konversi satuan** (mis. 1 lusin = 12 pcs), dan **deteksi nota ganda** sebelum menambah stok secara atomik.
- **Admin Commander (`admin` / `admin123`):**
  - Kelola semua akun customer, ubah paket/masa aktif/kuota nota AI, reset password pelanggan, setujui/tolak bukti Saweria, balas tiket bantuan, ubah tautan Saweria & harga, lihat Log Audit.
  - **Mode Bantuan POS:** Admin dapat memeriksa langsung katalog & transaksi customer yang bingung, mengoreksi stok, atau melakukan refund bantuan.

## Mulai Lokal

1. Pasang Node.js 22+ (direkomendasikan 24 LTS).
2. Buat `.env.local` dari `.env.example` dan isi `GEMINI_API_KEY` (opsional `SAWERIA_PRO_URL`, `ADMIN_PASSWORD`).
3. Jalankan:
   ```bash
   npm install
   npm run dev
   ```
4. Buka `http://localhost:3000`.
   - Login Admin Commander: username **`admin`**, password **`admin123`** (ubah lewat `ADMIN_PASSWORD` di produksi).
   - Database lokal tersimpan otomatis di `data/laba.sqlite`.

## Migrasi PostgreSQL / Supabase

Gunakan skema multi-tenant di `migrations/002_saas_multitenant.sql` melalui:
```bash
npm run db:migrate
```

## Pengujian

```bash
npm test
npm run build
```
