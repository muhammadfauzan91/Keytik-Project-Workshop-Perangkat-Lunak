# KEYTIK - Web Admin Dashboard
**Aplikasi Web Dashboard Administrator untuk Sistem Peminjaman Kunci Ruangan & Infokus Gedung TIK**

Dibangun menggunakan **React**, **Vite**, **Tailwind CSS**, **Axios**, **`qrcode.react`**, **`lucide-react`**, dan **React Router**.

---

## 📁 Struktur Arsitektur Modular

```text
web-admin/src/
├── services/
│   └── api.js                   # Axios instance terpusat ke backend (http://localhost:5000/api) + JWT Interceptor
├── context/
│   └── AuthContext.jsx          # State otentikasi login admin, validasi role, persistence localStorage
├── components/
│   ├── ProtectedRoute.jsx       # Route guard memastikan hanya role Admin yang dapat mengakses
│   ├── Sidebar.jsx              # Navigasi sidebar bernuansa biru/indigo profesional & profil admin
│   └── AdminLayout.jsx          # Layout container dengan top navigation header & tanggal
├── pages/
│   ├── LoginPage.jsx            # Halaman login modern + Quick-fill demo account
│   ├── DashboardPage.jsx        # Ringkasan metrik ruangan/infokus & peminjaman aktif real-time
│   ├── InventoryPage.jsx        # Tab Kelola Ruangan (Teori/Lab) & Tab Infokus (CRUD Modal)
│   ├── QrGeneratorPage.jsx      # Tombol Generate QR Harian + 2 QR Code besar (Pinjam & Kembali) siap cetak A4
│   └── VerificationPage.jsx     # Antrean verifikasi meja admin + tombol persetujuan & modal bukti pengembalian
├── App.jsx                      # Routing aplikasi & Provider
├── index.css                    # Tailwind directives & CSS cetak (@media print)
└── main.jsx                     # Entry point React
```

---

## 🚀 Cara Menjalankan

1. Pastikan backend server KEYTIK telah berjalan di `http://localhost:5000`.
2. Jalankan development server:
   ```bash
   cd web-admin
   npm run dev
   ```
3. Buka browser pada URL yang ditampilkan (default: `http://localhost:3000`).

---

## 🔑 Akun Login Administrator

- **Username / NIP:** `admin`
- **Password:** `password123`
*(Tersedia tombol satu-klik "Gunakan Akun Demo Admin" pada halaman login)*

---

## 🌟 Fitur Utama Dashboard

1. **Dashboard Real-time Monitoring**:
   - Menampilkan total ruangan & infokus (Tersedia, Dipinjam, Maintenance/Rusak).
   - Tabel transaksi aktif menampilkan siapa yang sedang meminjam ruangan/infokus saat ini secara real-time.

2. **Kelola Inventaris (Ruangan & Infokus)**:
   - **Tab Ruangan:** Pengelolaan Ruang Teori (bisa dipinjam Dosen & Mahasiswa) dan Ruang Lab (khusus Dosen).
   - **Tab Infokus:** Pengelolaan unit proyektor / infokus.
   - Dilengkapi modal Tambah / Edit, filter status & pencarian instan.

3. **QR Code Generator Harian (Print-Ready)**:
   - Tombol pembuatan token harian baru yang otomatis menonaktifkan token lama.
   - Menampilkan 2 kartu QR Code berukuran besar: **QR Peminjaman** & **QR Pengembalian**.
   - Dilengkapi tombol cetak langsung (*Print Lembar QR A4*) dengan format bersih tanpa sidebar.

4. **Verifikasi Pengembalian & Bukti Transaksi**:
   - Memantau antrean pengguna yang telah melakukan scan QR Pengembalian di Lobi TIK.
   - Admin memeriksa fisik kunci/infokus di meja, lalu klik *"Setujui Pengembalian"*.
   - Sistem secara otomatis menghitung total durasi pemakaian dan menampilkan modal **Bukti Pengembalian / Invoice** yang dapat dicetak.
