# DompetKu — Catatan Keuangan Pribadi (Node.js + SQLite / Turso)

Aplikasi web catatan keuangan pribadi (desktop & mobile PWA) tanpa dependency eksternal (`npm install` tidak diperlukan).

- **Mode Lokal**: Otomatis memakai SQLite lokal (`database/keuangan.db`) dengan `node:sqlite`.
- **Mode Online Gratis (Vercel + Turso, tanpa kartu kredit)**: Jika `TURSO_DATABASE_URL` diisi, otomatis terhubung ke **Turso (SQLite Cloud gratis)** melalui HTTP Pipeline API bawaan `fetch`.

## Struktur Folder

```text
catatan-keuangan/
├── package.json         # Konfigurasi proyek & script "npm start"
├── vercel.json          # Konfigurasi deploy gratis di Vercel
├── render.yaml          # Opsi alternatif blueprint Render
├── db.js                # Mendukung SQLite lokal & Turso Cloud otomatis
├── server.js            # Server HTTP lokal & akses HP via Wi-Fi
├── lib/
│   └── http.js          # Helper bersama (validasi, JSON response, init DB)
├── api/                 # Endpoint serverless untuk Vercel
│   ├── health.js        # GET /api/health
│   ├── transaksi.js     # GET & POST /api/transaksi
│   └── transaksi/[id].js# PUT & DELETE /api/transaksi/:id
├── database/
│   └── keuangan.db      # File SQLite lokal (otomatis diabaikan git)
└── public/
    ├── index.html       # Struktur desktop & mobile (bottom nav + bottom sheet)
    ├── style.css        # Desain responsif desktop & mobile
    ├── app.js           # Logika UI, fetch API, filter, edit, hapus, export CSV
    ├── manifest.json    # Web App Manifest (Add to Home Screen)
    └── icon.svg         # Ikon aplikasi
```

## Cara Deploy Gratis Tanpa Kartu: **Vercel + Turso**

### Langkah 1: Buat Database Gratis di Turso
1. Login di https://turso.tech dengan akun GitHub.
2. Buat database baru bernama `dompetku`.
3. Salin dua nilai ini dari halaman database:
   - `TURSO_DATABASE_URL` (contoh: `libsql://dompetku-nama.turso.io`)
   - `TURSO_AUTH_TOKEN` (klik **Generate Token**)

### Langkah 2: Push Kode ke GitHub
```bash
git add .
git commit -m "Siapkan deploy Vercel + Turso"
git push
```

### Langkah 3: Deploy di Vercel
1. Login di https://vercel.com dengan akun GitHub.
2. Klik **Add New…** → **Project** → pilih repository `dompetku` → klik **Import**.
3. Pada **Framework Preset**, biarkan **Other**.
4. Buka bagian **Environment Variables**, tambahkan:
   - `TURSO_DATABASE_URL` = *(URL dari Turso)*
   - `TURSO_AUTH_TOKEN` = *(Token dari Turso)*
5. Klik **Deploy** dan tunggu ~30 detik sampai selesai.
6. Buka link `https://dompetku-xxxx.vercel.app` dari HP kamu! Indikator status akan tampil **Terhubung ke Turso Cloud**.

## Cara Menjalankan di Komputer & HP (Wi-Fi Sama)

```bash
npm start
```

## Endpoint API

| Method | Endpoint | Fungsi |
|---|---|---|
| `GET` | `/api/transaksi` | Daftar transaksi, ringkasan saldo, kategori, & status DB |
| `POST` | `/api/transaksi` | Tambah transaksi baru |
| `PUT` | `/api/transaksi/:id` | Ubah transaksi berdasarkan ID |
| `DELETE` | `/api/transaksi/:id` | Hapus transaksi berdasarkan ID |
| `GET` | `/api/health` | Health check server & mode database |
