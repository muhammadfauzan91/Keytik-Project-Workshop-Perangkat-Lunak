-- ==============================================================
-- MIGRATION: Jadwal Piket Mahasiswa, Kelas, & No HP
-- Database: keytik_db
-- ==============================================================

USE `keytik_db`;

-- 1. Tambah kolom hari_piket, kelas, dan no_hp pada tabel users jika belum ada
ALTER TABLE `users` 
ADD COLUMN `kelas` VARCHAR(50) NULL AFTER `semester`,
ADD COLUMN `no_hp` VARCHAR(20) NULL AFTER `kelas`,
ADD COLUMN `hari_piket` ENUM('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat') NULL AFTER `no_hp`;

-- 2. Update data dummy mahasiswa sesuai spesifikasi:
-- Ahmad Fauzi (220101001) -> hari_piket = 'Kamis'
UPDATE `users` 
SET `hari_piket` = 'Kamis', `kelas` = 'TI-3A', `no_hp` = '081234567893' 
WHERE `identifier` = '220101001';

-- Dewi Lestari (230101002) -> hari_piket = 'Senin'
UPDATE `users` 
SET `hari_piket` = 'Senin', `kelas` = 'TI-1E', `no_hp` = '081234567894' 
WHERE `identifier` = '230101002';
