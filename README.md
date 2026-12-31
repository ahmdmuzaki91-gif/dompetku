# DompetKu — Catatan Keuangan Pribadi (Node.js + SQLite / Turso)

Aplikasi web catatan keuangan pribadi (desktop & mobile PWA) tanpa dependency eksternal (`npm install` tidak diperlukan).

- **Mode Lokal**: Otomatis memakai SQLite lokal (`database/keuangan.db`) dengan `node:sqlite`.
- **Mode Cloud (Deploy Gratis)**: Jika `TURSO_DATABASE_URL` diisi, otomatis terhubung ke **Turso (SQLite Cloud gratis)** melalui HTTP Pipeline API bawaan `fetch`.

## Struktur Folder

```text
catatan-keuangan/
├── package.json         # Konfigurasi proyek & script "npm start"
├── db.js                # Mendukung SQLite lokal & Turso Cloud otomatis
├── server.js            # Server HTTP, REST API, & akses lokal Wi-Fi
├── render.yaml          # Konfigurasi Blueprint deploy gratis di Render
├── .gitignore           # Melindungi database/ dan .env agar tidak ter-upload
├── .env.example         # Contoh environment variable untuk Turso
├── database/
│   └── keuangan.db      # File SQLite lokal (dibuat otomatis saat jalan di komputer)
└── public/
    ├── index.html       # Struktur desktop & mobile (bottom nav + bottom sheet)
    ├── style.css        # Desain responsif desktop & mobile
    ├── app.js           # Logika UI, fetch API, filter, edit, hapus, export CSV
    ├── manifest.json    # Web App Manifest (Add to Home Screen)
    └── icon.svg         # Ikon aplikasi
```

## Cara Menjalankan di Komputer & HP (Wi-Fi Sama)

```bash
npm start
```

Terminal akan menampilkan URL untuk komputer (`http://localhost:3000`) dan URL untuk HP di Wi-Fi yang sama (`http://IP_LOKAL:3000`).

---

## Cara Deploy Gratis: Turso (Database) + Render (Server)

### Langkah 1: Buat Database Gratis di Turso
1. Daftar / login di https://turso.tech (bisa pakai akun GitHub).
2. Buat database baru (misalnya bernama `dompetku`).
3. Salin dua nilai ini dari halaman database:
   - **Database URL** (contoh: `libsql://dompetku-nama.turso.io`) → isi ke `TURSO_DATABASE_URL`
   - **Auth Token** (klik **Generate Token**) → isi ke `TURSO_AUTH_TOKEN`

### Langkah 2: Upload Proyek ke GitHub
1. Buat repository baru di GitHub (misalnya `dompetku`).
2. Di folder proyek, jalankan:
   ```bash
   git init
   git add .
   git commit -m "Deploy DompetKu ke Render + Turso"
   git branch -M main
   git remote add origin https://github.com/USERNAME/dompetku.git
   git push -u origin main
   ```
   *(File `database/keuangan.db` otomatis tidak ikut ter-upload karena sudah ada di `.gitignore`.)*

### Langkah 3: Deploy Gratis di Render
1. Daftar / login di https://render.com (bisa pakai akun GitHub).
2. Klik **New +** → **Web Service** → pilih repo `dompetku`.
   *(Atau pilih **Blueprint** agar otomatis membaca file `render.yaml`.)*
3. Pastikan pengaturan berikut:
   - **Runtime**: `Node`
   - **Plan**: `Free`
   - **Build Command**: `echo "Tidak perlu build tambahan"`
   - **Start Command**: `npm start`
4. Di bagian **Environment Variables**, tambahkan:
   - `NODE_VERSION` = `22`
   - `TURSO_DATABASE_URL` = *(paste URL dari Turso)*
   - `TURSO_AUTH_TOKEN` = *(paste Token dari Turso)*
5. Klik **Deploy Web Service**. Tunggu 1–2 menit sampai status menjadi **Live**.
6. Buka link `https://nama-app.onrender.com` di HP! Indikator di bawah judul **DompetKu** akan berubah menjadi **Terhubung ke Turso Cloud**.

> **Catatan Free Tier Render:** Jika tidak diakses selama ~15 menit, server Render akan *sleep* sementara dan butuh sekitar 30–60 detik untuk bangun lagi saat pertama kali dibuka. Data keuanganmu di **Turso Cloud tetap aman permanen** dan tidak hilang.

## Endpoint API

| Method | Endpoint | Fungsi |
|---|---|---|
| `GET` | `/api/transaksi` | Daftar transaksi, ringkasan saldo, kategori, & status DB |
| `POST` | `/api/transaksi` | Tambah transaksi baru |
| `PUT` | `/api/transaksi/:id` | Ubah transaksi berdasarkan ID |
| `DELETE` | `/api/transaksi/:id` | Hapus transaksi berdasarkan ID |
| `GET` | `/api/health` | Health check server & mode database |
