-- ===================================================================
-- MIGRASI: Tabel Pengaturan Lokasi & Geofencing Dinamis KEYTIK
-- ===================================================================

CREATE TABLE IF NOT EXISTS pengaturan_lokasi (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama_lokasi VARCHAR(100) NOT NULL DEFAULT 'Lobi Gedung TIK PNL',
  latitude DOUBLE NOT NULL,
  longitude DOUBLE NOT NULL,
  radius_meter INT NOT NULL DEFAULT 50,
  is_active BOOLEAN NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Data default Lobi Gedung TIK PNL (Politeknik Negeri Lhokseumawe)
INSERT INTO pengaturan_lokasi (id, nama_lokasi, latitude, longitude, radius_meter, is_active)
VALUES (1, 'Lobi Gedung TIK PNL', 5.118449, 97.155855, 50, 1)
ON DUPLICATE KEY UPDATE 
  nama_lokasi = VALUES(nama_lokasi),
  latitude = VALUES(latitude),
  longitude = VALUES(longitude),
  radius_meter = VALUES(radius_meter),
  is_active = VALUES(is_active);
