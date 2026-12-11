# KEYTIK - Mobile App (Mahasiswa & Dosen)
**Aplikasi Mobile Flutter untuk Sistem Peminjaman Kunci Ruangan & Infokus Gedung TIK**

Aplikasi mobile berbasis **Flutter** dengan arsitektur **Feature-First Modular**, mengintegrasikan:
- Autentikasi JWT (NIM / NIP)
- Validasi Lokasi Geofencing Lobi TIK (`geolocator`)
- Scanner QR Code fisik (`mobile_scanner`) + Opsi Input Manual Token untuk Pengujian di Emulator
- Dynamic Dropdown (Saring Ruang Teori vs Lab sesuai role Dosen/Mahasiswa)
- Status Peminjaman Aktif & Penerbitan Invoice Digital

---

## 📁 Struktur Arsitektur Feature-First

```text
mobile-app/lib/
├── core/
│   ├── constants/
│   │   └── api_constants.dart       # Base URL API (dapat disesuaikan untuk Emulator / HP Fisik via menu pengaturan)
│   └── services/
│       ├── api_service.dart         # HTTP Client + Auto Inject Bearer JWT Token dari SharedPreferences
│       └── location_service.dart    # Pengambilan koordinat GPS real-time via `geolocator`
├── features/
│   ├── auth/
│   │   ├── auth_provider.dart       # State management profil, role, semester, dan tingkat
│   │   └── login_screen.dart        # Login NIM/NIP + Tombol Cepat Akun Demo (Ahmad / Dr. Budi)
│   ├── dashboard/
│   │   └── dashboard_screen.dart    # Kartu Profil & Tingkat, Status Peminjaman Aktif, Tombol Aksi Utama
│   ├── borrow/
│   │   ├── scan_qr_screen.dart      # Scanner kamera QR + Opsi Input Manual Token (Sangat praktis untuk Emulator)
│   │   └── borrow_form_screen.dart  # Form pemilihan Ruangan (filter role), Dosen Pengajar, Infokus, & Keperluan
│   └── history/
│       ├── history_screen.dart      # Daftar riwayat transaksi peminjaman
│       └── invoice_detail_screen.dart # Tampilan Invoice Digital resmi dengan rincian durasi & verifikator
└── main.dart                        # Inisialisasi Provider, Theme Material 3, & Root Route
```

---

## 🚀 Panduan Menjalankan Aplikasi

### 1. Jalankan Backend Terlebih Dahulu
Pastikan REST API backend KEYTIK aktif di port 5000:
```bash
cd backend
npm run dev
```

### 2. Jalankan Mobile App
```bash
cd mobile-app
flutter pub get
flutter run
```

### 💡 Konfigurasi Base URL Server
- **Di Android Emulator:** Aplikasi default menggunakan `http://10.0.2.2:5000/api` (karena `10.0.2.2` adalah alias host komputer pada Android Emulator).
- **Di HP Fisik (Kabel / WiFi):** Buka ikon **Pengaturan (Settings)** di pojok kanan atas layar login aplikasi, lalu ubah URL menjadi IP lokal komputer Anda (contoh: `http://192.168.1.15:5000/api`).

---

## 👥 Akun Demo untuk Pengujian (Password: `password123`)

| Role | NIM / NIP | Nama Pengguna | Hak Akses Ruangan |
| :--- | :--- | :--- | :--- |
| **Mahasiswa** | `220101001` | Ahmad Fauzi (Tingkat 3 • Smt 5) | **Hanya Ruang Teori** + Wajib memilih Dosen Pengajar |
| **Mahasiswa** | `230101002` | Dewi Lestari (Tingkat 1 • Smt 2) | **Hanya Ruang Teori** + Wajib memilih Dosen Pengajar |
| **Dosen** | `198501012010121001` | Dr. Ir. Budi Santoso, M.Kom | **Ruang Teori & Laboratorium** |

---

## 📸 Cara Testing Scan QR di Android Emulator

Karena Android Emulator seringkali tidak memiliki kamera QR fisik:
1. Saat berada di layar **Scan QR Peminjaman** atau **Scan QR Pengembalian**, klik tombol putih di bagian bawah:
   👉 **"Testing di Emulator? Input Token Manual"**
2. Klik tombol chip **"Pakai Sample Seeder"** (atau masukkan token `KEYTIK-PINJAM-SAMPLE-001` / `KEYTIK-KEMBALI-SAMPLE-001`).
3. Klik **"Proses Token Manual"** $\rightarrow$ Sistem akan memvalidasi token dan posisi GPS secara otomatis!
