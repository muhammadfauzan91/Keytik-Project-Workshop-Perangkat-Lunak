-- ==============================================================
-- DATABASE SCHEMA: KEYTIK (Sistem Peminjaman Kunci & Infokus TIK)
-- ==============================================================

CREATE DATABASE IF NOT EXISTS `keytik_db` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `keytik_db`;

-- Matikan foreign key check saat drop table
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `jam_ganti`;
DROP TABLE IF EXISTS `jadwal_kelas`;
DROP TABLE IF EXISTS `transaksi_peminjaman`;
DROP TABLE IF EXISTS `qr_tokens`;
DROP TABLE IF EXISTS `infokus`;
DROP TABLE IF EXISTS `ruangan`;
DROP TABLE IF EXISTS `users`;
SET FOREIGN_KEY_CHECKS = 1;

-- ==============================================================
-- 1. TABEL: users
-- Menyimpan data Admin, Dosen, dan Mahasiswa
-- ==============================================================
CREATE TABLE `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `identifier` VARCHAR(50) NOT NULL UNIQUE COMMENT 'NIM Mahasiswa / NIP Dosen / Username Admin',
  `nama` VARCHAR(100) NOT NULL,
  `password` VARCHAR(255) NOT NULL COMMENT 'Bcrypt hash',
  `role` ENUM('admin', 'dosen', 'mahasiswa') NOT NULL,
  `prodi` VARCHAR(100) NULL COMMENT 'Program Studi (untuk Dosen/Mahasiswa)',
  `semester` INT NULL COMMENT 'Semester berjalan (1-8 untuk Mahasiswa)',
  `kelas` VARCHAR(50) NULL COMMENT 'Kelas Mahasiswa (misal: TI-1E, SIB-2A)',
  `no_hp` VARCHAR(20) NULL COMMENT 'Nomor WhatsApp / HP',
  `hari_piket` ENUM('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Semua Hari') NULL COMMENT 'Jadwal piket harian untuk Mahasiswa',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_identifier` (`identifier`),
  INDEX `idx_role` (`role`),
  INDEX `idx_hari_piket` (`hari_piket`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==============================================================
-- 2. TABEL: ruangan
-- Inventaris Ruangan Kategori Teori dan Laboratorium
-- ==============================================================
CREATE TABLE `ruangan` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `kode_ruangan` VARCHAR(20) NOT NULL UNIQUE,
  `nama_ruangan` VARCHAR(100) NOT NULL,
  `kategori` ENUM('Teori', 'Lab') NOT NULL,
  `status` ENUM('Tersedia', 'Dipinjam', 'Maintenance') NOT NULL DEFAULT 'Tersedia',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_kategori_status` (`kategori`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==============================================================
-- 3. TABEL: infokus
-- Inventaris Proyektor / Infokus Gedung TIK
-- ==============================================================
CREATE TABLE `infokus` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `kode_infokus` VARCHAR(20) NOT NULL UNIQUE,
  `merk_model` VARCHAR(100) NOT NULL,
  `status` ENUM('Tersedia', 'Dipinjam', 'Rusak') NOT NULL DEFAULT 'Tersedia',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==============================================================
-- 4. TABEL: qr_tokens
-- Token QR dinamis harian untuk Validasi Pinjam & Kembali di Lobi TIK
-- ==============================================================
CREATE TABLE `qr_tokens` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `token_pinjam` VARCHAR(100) NOT NULL UNIQUE,
  `token_kembali` VARCHAR(100) NOT NULL UNIQUE,
  `tanggal` DATE NOT NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_active_date` (`is_active`, `tanggal`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==============================================================
-- 5. TABEL: transaksi_peminjaman
-- Transaksi Peminjaman Kunci Ruangan & Infokus
-- ==============================================================
CREATE TABLE `transaksi_peminjaman` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `ruangan_id` INT NOT NULL,
  `infokus_id` INT NULL,
  `waktu_pinjam` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `waktu_kembali` DATETIME NULL,
  `total_durasi` INT NULL COMMENT 'Total durasi peminjaman dalam menit',
  `status` ENUM('Dipinjam', 'Menunggu Verifikasi', 'Selesai', 'Dibatalkan') NOT NULL DEFAULT 'Dipinjam',
  `keperluan` VARCHAR(255) NULL,
  `verified_by` INT NULL COMMENT 'User Admin yang memverifikasi pengembalian',
  `verified_at` DATETIME NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_transaksi_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_transaksi_ruangan` FOREIGN KEY (`ruangan_id`) REFERENCES `ruangan` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_transaksi_infokus` FOREIGN KEY (`infokus_id`) REFERENCES `infokus` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_transaksi_verifier` FOREIGN KEY (`verified_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  INDEX `idx_status` (`status`),
  INDEX `idx_user_status` (`user_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==============================================================
-- DATA SEEDER DUMMY
-- Catatan: Password default untuk semua user seeder adalah: password123
-- Hash Bcrypt: $2a$10$j//ARKe2kEpgjYc7StGoZ.s/kBGHjanUkLLjIuUwcd/ZR4H6cUA0y
-- ==============================================================

-- 1. Seeder Users (1 Admin, 2 Dosen, 2 Mahasiswa)
INSERT INTO `users` (`identifier`, `nama`, `password`, `role`, `prodi`, `semester`, `kelas`, `no_hp`, `hari_piket`) VALUES
-- 1 Admin
('admin', 'Administrator Gedung TIK', '$2a$10$j//ARKe2kEpgjYc7StGoZ.s/kBGHjanUkLLjIuUwcd/ZR4H6cUA0y', 'admin', 'Teknologi Informasi', NULL, NULL, '081234567890', NULL),
-- 2 Dosen
('198501012010121001', 'Dr. Ir. Budi Santoso, M.Kom', '$2a$10$j//ARKe2kEpgjYc7StGoZ.s/kBGHjanUkLLjIuUwcd/ZR4H6cUA0y', 'dosen', 'D4 Teknik Informatika', NULL, NULL, '081234567891', NULL),
('199002152015042002', 'Siti Aminah, M.T.', '$2a$10$j//ARKe2kEpgjYc7StGoZ.s/kBGHjanUkLLjIuUwcd/ZR4H6cUA0y', 'dosen', 'D4 Sistem Informasi Bisnis', NULL, NULL, '081234567892', NULL),
-- 2 Mahasiswa (Ahmad Fauzi: Smt 5 -> Tingkat 3, Kamis; Dewi Lestari: Smt 2 -> Tingkat 1, Senin)
('220101001', 'Ahmad Fauzi', '$2a$10$j//ARKe2kEpgjYc7StGoZ.s/kBGHjanUkLLjIuUwcd/ZR4H6cUA0y', 'mahasiswa', 'D4 Teknik Informatika', 5, 'TI-3A', '081234567893', 'Kamis'),
('230101002', 'Dewi Lestari', '$2a$10$j//ARKe2kEpgjYc7StGoZ.s/kBGHjanUkLLjIuUwcd/ZR4H6cUA0y', 'mahasiswa', 'D4 Teknik Informatika', 2, 'TI-1E', '081234567894', 'Senin');

-- 2. Seeder Ruangan (3 Ruang Teori, 2 Ruang Lab)
INSERT INTO `ruangan` (`kode_ruangan`, `nama_ruangan`, `kategori`, `status`) VALUES
-- 3 Ruang Teori
('RT-101', 'Ruang Teori 101 (Lantai 1)', 'Teori', 'Tersedia'),
('RT-102', 'Ruang Teori 102 (Lantai 1)', 'Teori', 'Tersedia'),
('RT-201', 'Ruang Teori 201 (Lantai 2)', 'Teori', 'Tersedia'),
-- 2 Ruang Lab
('LAB-01', 'Laboratorium Komputer & Rekayasa Perangkat Lunak', 'Lab', 'Tersedia'),
('LAB-02', 'Laboratorium Jaringan & Keamanan Siber', 'Lab', 'Tersedia');

-- 3. Seeder Infokus (3 Infokus)
INSERT INTO `infokus` (`kode_infokus`, `merk_model`, `status`) VALUES
('INF-01', 'Epson EB-X500 (Unit Lobi A)', 'Tersedia'),
('INF-02', 'Sony VPL-DX221 (Unit Ruang Server)', 'Tersedia'),
('INF-03', 'BenQ MX550 (Unit Multimedia Lab)', 'Tersedia');

-- 4. Seeder QR Token Aktif untuk Pengujian Langsung
INSERT INTO `qr_tokens` (`token_pinjam`, `token_kembali`, `tanggal`, `is_active`) VALUES
('KEYTIK-PINJAM-SAMPLE-001', 'KEYTIK-KEMBALI-SAMPLE-001', CURDATE(), TRUE);

-- ==============================================================
-- 6. TABEL PENGATURAN LOKASI & GEOFENCING DINAMIS
-- ==============================================================
CREATE TABLE IF NOT EXISTS `pengaturan_lokasi` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `nama_lokasi` VARCHAR(100) NOT NULL DEFAULT 'Lobi Gedung TIK PNL',
  `latitude` DOUBLE NOT NULL,
  `longitude` DOUBLE NOT NULL,
  `radius_meter` INT NOT NULL DEFAULT 50,
  `is_active` BOOLEAN NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Seeder Pengaturan Lokasi Lobi Gedung TIK PNL
INSERT INTO `pengaturan_lokasi` (`id`, `nama_lokasi`, `latitude`, `longitude`, `radius_meter`, `is_active`) VALUES
(1, 'Lobi Gedung TIK PNL', 5.120536, 97.156500, 50, 1)
ON DUPLICATE KEY UPDATE 
  `nama_lokasi` = VALUES(`nama_lokasi`),
  `latitude` = VALUES(`latitude`),
  `longitude` = VALUES(`longitude`),
  `radius_meter` = VALUES(`radius_meter`),
  `is_active` = VALUES(`is_active`);

-- ==============================================================
-- 7. TABEL: jadwal_kelas
-- Menyimpan Jadwal Perkuliahan (PBM) per Hari, Ruangan, dan Dosen
-- ==============================================================
CREATE TABLE IF NOT EXISTS `jadwal_kelas` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `hari` ENUM('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat') NOT NULL,
  `jam_mulai` TIME NOT NULL,
  `jam_selesai` TIME NOT NULL,
  `kelas` VARCHAR(20) NOT NULL,
  `mata_kuliah` VARCHAR(100) NOT NULL,
  `ruangan_id` INT NOT NULL,
  `dosen_id` INT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_jadwal_ruangan` FOREIGN KEY (`ruangan_id`) REFERENCES `ruangan` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_jadwal_dosen` FOREIGN KEY (`dosen_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  INDEX `idx_hari_kelas` (`hari`, `kelas`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================
-- 8. TABEL: jam_ganti
-- Menyimpan Pengajuan Kelas Pengganti / Jam Ganti Khusus Dosen
-- ==============================================================
CREATE TABLE IF NOT EXISTS `jam_ganti` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `dosen_id` INT NOT NULL,
  `ruangan_id` INT NOT NULL,
  `kelas` VARCHAR(20) NOT NULL,
  `mata_kuliah` VARCHAR(100) NOT NULL,
  `tanggal` DATE NOT NULL,
  `jam_mulai` TIME NOT NULL,
  `jam_selesai` TIME NOT NULL,
  `keterangan` VARCHAR(255) NULL,
  `status` ENUM('Aktif', 'Selesai', 'Dibatalkan') NOT NULL DEFAULT 'Aktif',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_jamganti_dosen` FOREIGN KEY (`dosen_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_jamganti_ruangan` FOREIGN KEY (`ruangan_id`) REFERENCES `ruangan` (`id`) ON DELETE RESTRICT,
  INDEX `idx_tanggal_status` (`tanggal`, `status`),
  INDEX `idx_dosen_status` (`dosen_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
