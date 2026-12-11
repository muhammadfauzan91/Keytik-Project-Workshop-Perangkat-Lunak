# KEYTIK - Backend REST API
**Sistem Peminjaman Kunci Ruangan & Infokus Gedung TIK**

Backend REST API modular menggunakan **Node.js**, **Express.js**, **MySQL** (`mysql2/promise`), **bcryptjs**, **jsonwebtoken**, **cors**, dan **dotenv**.

---

## 📁 Struktur Direktori

```text
backend/
├── config/
│   └── db.js                    # Koneksi Pool MySQL (mysql2/promise)
├── database/
│   └── schema.sql               # Skema 5 tabel + Data Seeder Dummy
├── middlewares/
│   └── authMiddleware.js        # Verifikasi JWT Token & RBAC Authorization
├── utils/
│   └── geofence.js              # Rumus Haversine ke Lobi TIK (50m) & Bypass GPS Flag
├── controllers/
│   ├── authController.js        # Login NIM/NIP & Auto Konversi Semester ke Tingkat
│   ├── inventoryController.js   # CRUD Ruangan (Teori/Lab) & CRUD Infokus
│   ├── qrController.js          # Generator QR Token Harian (Pinjam & Kembali)
│   ├── borrowController.js      # Validasi QR+GPS & Peminjaman (MySQL Transaction)
│   └── returnController.js      # Scan Kembali, Antrean Admin, Verifikasi Selesai
├── routes/
│   ├── authRoutes.js            # Routing Autentikasi
│   ├── inventoryRoutes.js       # Routing Inventaris Ruangan & Infokus
│   ├── qrRoutes.js              # Routing QR Token
│   ├── borrowRoutes.js          # Routing Peminjaman
│   └── returnRoutes.js          # Routing Pengembalian & Verifikasi
├── .env                         # Konfigurasi Environment Aktif
├── .env.example                 # Template Environment
├── package.json                 # Dependensi & Script
├── server.js                    # Entry Point Utama Aplikasi
└── README.md                    # Dokumentasi Lengkap API
```

---

## ⚙️ Persyaratan Sistem & Instalasi

1. **Node.js** v18+ & **MySQL / MariaDB** (misal: XAMPP, Laragon, atau Docker).
2. Buat database atau import skema SQL:
   ```bash
   mysql -u root -p < database/schema.sql
   ```
3. Salin file `.env.example` ke `.env` (jika belum ada) dan sesuaikan kredensial database Anda.
4. Jalankan server:
   ```bash
   # Mode Production / Standar
   npm start

   # Mode Development (auto-reload via nodemon)
   npm run dev
   ```

Server default berjalan di `http://localhost:5000`.

---

## 👥 Data Seeder Pengguna (Password Default: `password123`)

| Role | Identifier (NIM / NIP / Username) | Nama | Keterangan / Tingkat |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | Administrator Gedung TIK | Akses penuh CRUD, QR, & Verifikasi |
| **Dosen** | `198501012010121001` | Dr. Ir. Budi Santoso, M.Kom | Dapat meminjam Ruang Teori & Lab |
| **Dosen** | `199002152015042002` | Siti Aminah, M.T. | Dapat meminjam Ruang Teori & Lab |
| **Mahasiswa** | `220101001` | Ahmad Fauzi | Semester 5 -> **Tingkat 3** (Hanya Ruang Teori) |
| **Mahasiswa** | `230101002` | Dewi Lestari | Semester 2 -> **Tingkat 1** (Hanya Ruang Teori) |

---

## 📍 Fitur Geofencing GPS (Rumus Haversine)

Sistem memvalidasi jarak pengguna ke koordinat Lobi Gedung TIK (`max 50 meter`):
- Titik Pusat Lobi: `Latitude: -7.9467136`, `Longitude: 112.6156684`
- **Flag Testing:** Pada `.env`, nilai `DEV_BYPASS_GPS=true` mengizinkan pengujian API tanpa harus berada di lokasi fisik Lobi TIK. Jika ingin menguji validasi GPS asli, ubah menjadi `DEV_BYPASS_GPS=false`.

---

## 🔒 Konversi Otomatis Semester ke Tingkat (JWT Payload)

Pada payload JWT untuk mahasiswa:
- Semester 1 & 2 -> `Tingkat 1`
- Semester 3 & 4 -> `Tingkat 2`
- Semester 5 & 6 -> `Tingkat 3`
- Semester 7 & 8 -> `Tingkat 4`

---

## 📌 Ringkasan Endpoint REST API

Semua endpoint privat memerlukan Header:
`Authorization: Bearer <TOKEN_JWT>`

### 1. Autentikasi (`/api/auth`)
- `POST /api/auth/login` : Login menggunakan identifier (NIM/NIP/Username) & password.
- `GET /api/auth/profile` : Mengambil informasi profil pengguna yang sedang login.

### 2. Inventaris (`/api/inventory`)
- `GET /api/inventory/ruangan` : Daftar ruangan (filter: `?kategori=Teori|Lab&status=Tersedia|Dipinjam|Maintenance`).
- `GET /api/inventory/ruangan/:id` : Detail ruangan.
- `POST /api/inventory/ruangan` : Tambah ruangan *(Admin only)*.
- `PUT /api/inventory/ruangan/:id` : Perbarui ruangan *(Admin only)*.
- `DELETE /api/inventory/ruangan/:id` : Hapus ruangan *(Admin only)*.
- `GET /api/inventory/infokus` : Daftar infokus (filter: `?status=Tersedia|Dipinjam|Rusak`).
- `GET /api/inventory/infokus/:id` : Detail infokus.
- `POST /api/inventory/infokus` : Tambah infokus *(Admin only)*.
- `PUT /api/inventory/infokus/:id` : Perbarui infokus *(Admin only)*.
- `DELETE /api/inventory/infokus/:id` : Hapus infokus *(Admin only)*.

### 3. QR Token Harian (`/api/qr`)
- `POST /api/qr/generate-daily` : Nonaktifkan token lama & buat pasangan `token_pinjam` dan `token_kembali` baru *(Admin only)*.
- `GET /api/qr/active` : Mengambil token QR aktif hari ini.

### 4. Peminjaman Kunci & Infokus (`/api/borrow`)
- `POST /api/borrow/validate-qr` : Validasi token pinjam + GPS geofence + menampilkan ruangan sesuai role (Mahasiswa: Teori saja; Dosen: Teori & Lab).
- `POST /api/borrow` : Submit peminjaman menggunakan **MySQL Transaction** (`BEGIN` / `COMMIT` / `ROLLBACK` dengan `FOR UPDATE`) untuk mencegah *double booking*.
- `GET /api/borrow/active` : Daftar peminjaman aktif pengguna saat ini.
- `GET /api/borrow/my-history` : Riwayat peminjaman pengguna saat ini.
- `GET /api/borrow/all` : Seluruh data transaksi peminjaman *(Admin only)*.

### 5. Pengembalian & Verifikasi (`/api/return`)
- `POST /api/return/scan` : Peminjam scan token kembali + GPS -> transaksi berstatus `'Menunggu Verifikasi'`.
- `GET /api/return/queue` : Daftar antrean verifikasi pengembalian fisik *(Admin only)*.
- `POST /api/return/verify/:id` : Admin memverifikasi pengembalian fisik -> kalkulasi `total_durasi`, ubah status inventaris jadi `'Tersedia'`, dan transaksi menjadi `'Selesai'` *(Admin only)*.
