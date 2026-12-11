const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');

async function seedTester() {
  try {
    // 1. Modifikasi kolom hari_piket agar mendukung 'Semua Hari'
    await pool.query(
      "ALTER TABLE users MODIFY COLUMN hari_piket ENUM('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Semua Hari') NULL"
    );
    console.log('[Migration] Kolom hari_piket berhasil diubah mendukung Semua Hari');

    // 2. Hash password default 'password'
    const hashedPassword = await bcrypt.hash('password', 10);

    // 3. Masukkan atau update user 'tester'
    const query = `
      INSERT INTO users (identifier, nama, password, role, prodi, semester, kelas, no_hp, hari_piket)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        nama = VALUES(nama),
        password = VALUES(password),
        role = VALUES(role),
        prodi = VALUES(prodi),
        semester = VALUES(semester),
        kelas = VALUES(kelas),
        no_hp = VALUES(no_hp),
        hari_piket = VALUES(hari_piket)
    `;

    await pool.query(query, [
      'tester',
      'Akun Penguji (Tester Bebas Hari)',
      hashedPassword,
      'mahasiswa',
      'Teknik Informatika',
      5,
      'TI.3E',
      '081234567899',
      'Semua Hari'
    ]);

    const [rows] = await pool.query(
      "SELECT id, identifier, nama, role, semester, kelas, hari_piket FROM users WHERE identifier = 'tester'"
    );
    console.log('[Success] Akun tester berhasil dibuat/diperbarui:');
    console.log(JSON.stringify(rows[0], null, 2));
  } catch (err) {
    console.error('[Error] Gagal seed tester account:', err);
  } finally {
    process.exit();
  }
}

seedTester();
