const { pool } = require('../config/db');

async function migrateJamGanti() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`jam_ganti\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`dosen_id\` INT NOT NULL,
        \`ruangan_id\` INT NOT NULL,
        \`kelas\` VARCHAR(20) NOT NULL,
        \`mata_kuliah\` VARCHAR(100) NOT NULL,
        \`tanggal\` DATE NOT NULL,
        \`jam_mulai\` TIME NOT NULL,
        \`jam_selesai\` TIME NOT NULL,
        \`keterangan\` VARCHAR(255) NULL,
        \`status\` ENUM('Aktif', 'Selesai', 'Dibatalkan') NOT NULL DEFAULT 'Aktif',
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_jamganti_dosen\` FOREIGN KEY (\`dosen_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_jamganti_ruangan\` FOREIGN KEY (\`ruangan_id\`) REFERENCES \`ruangan\` (\`id\`) ON DELETE RESTRICT,
        INDEX \`idx_tanggal_status\` (\`tanggal\`, \`status\`),
        INDEX \`idx_dosen_status\` (\`dosen_id\`, \`status\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    const [rows] = await pool.query('DESCRIBE jam_ganti');
    console.log('[Success] Tabel jam_ganti siap:');
    console.log(rows.map((r) => `${r.Field}: ${r.Type}`).join('\n'));
  } catch (err) {
    console.error('[Error Migrasi jam_ganti]:', err);
    process.exitCode = 1;
  } finally {
    process.exit();
  }
}

migrateJamGanti();
