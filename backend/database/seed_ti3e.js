const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');

/**
 * Seeder Data Riil Gedung TIK & Kelas TI.3E
 * - Membuat tabel jadwal_kelas jika belum ada
 * - Menambahkan 11 Ruangan Gedung TIK (Lab & Teori)
 * - Menambahkan 8 Akun Dosen (DSN001 - DSN008)
 * - Menambahkan 25 Mahasiswa Kelas TI.3E (Piket Senin - Jumat, 5 mahasiswa/hari)
 * - Menambahkan 15 Jadwal Kuliah Semester Gasal TA 2026-2027 Kelas TI.3E
 *
 * Aman dijalankan berulang (Idempotent). Password default akun baru: 123456
 */
async function seedTI3E() {
  const connection = await pool.getConnection();

  try {
    console.log('=======================================================');
    console.log('Memulai Migrasi Tabel jadwal_kelas & Seeder Data TI.3E');
    console.log('=======================================================');

    // 0. Pastikan tabel jadwal_kelas sudah tersedia di database live
    await connection.query(`
      CREATE TABLE IF NOT EXISTS \`jadwal_kelas\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`hari\` ENUM('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat') NOT NULL,
        \`jam_mulai\` TIME NOT NULL,
        \`jam_selesai\` TIME NOT NULL,
        \`kelas\` VARCHAR(20) NOT NULL,
        \`mata_kuliah\` VARCHAR(100) NOT NULL,
        \`ruangan_id\` INT NOT NULL,
        \`dosen_id\` INT NOT NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_jadwal_ruangan\` FOREIGN KEY (\`ruangan_id\`) REFERENCES \`ruangan\` (\`id\`) ON DELETE RESTRICT,
        CONSTRAINT \`fk_jadwal_dosen\` FOREIGN KEY (\`dosen_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE,
        INDEX \`idx_hari_kelas\` (\`hari\`, \`kelas\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    console.log('[1/5] Tabel jadwal_kelas siap.');

    // Hash password default '123456'
    const defaultPasswordHash = await bcrypt.hash('123456', 10);

    // A. DATA RUANGAN GEDUNG TIK (4 Lab + 7 Teori)
    const ruanganData = [
      // Lab
      { kode: 'TIK.101', nama: 'Lab Pengolahan Citra Digital', kategori: 'Lab' },
      { kode: 'TIK.102', nama: 'Lab Workshop RPL', kategori: 'Lab' },
      { kode: 'TIK.106', nama: 'Lab Pemrograman Mobile', kategori: 'Lab' },
      { kode: 'TIK.307', nama: 'Lab Keamanan Jaringan Komputer', kategori: 'Lab' },
      // Teori
      { kode: 'TIK.211', nama: 'Ruang Teori 211', kategori: 'Teori' },
      { kode: 'TIK.213', nama: 'Ruang Teori 213', kategori: 'Teori' },
      { kode: 'TIK.214', nama: 'Ruang Teori 214', kategori: 'Teori' },
      { kode: 'TIK.301', nama: 'Ruang Teori 301', kategori: 'Teori' },
      { kode: 'TIK.303', nama: 'Ruang Teori 303', kategori: 'Teori' },
      { kode: 'TIK.305', nama: 'Ruang Teori 305', kategori: 'Teori' },
      { kode: 'TIK.308', nama: 'Ruang Teori 308', kategori: 'Teori' },
    ];

    for (const r of ruanganData) {
      await connection.query(
        `INSERT IGNORE INTO ruangan (kode_ruangan, nama_ruangan, kategori, status)
         VALUES (?, ?, ?, 'Tersedia')`,
        [r.kode, r.nama, r.kategori]
      );
    }
    console.log(`[2/5] ${ruanganData.length} Ruangan Gedung TIK berhasil diproses (INSERT IGNORE).`);

    // B. DATA AKUN DOSEN (DSN001 - DSN008)
    const dosenData = [
      { identifier: 'DSN001', nama: 'M. Khadafi, ST., M.T' },
      { identifier: 'DSN002', nama: 'Mahdi, ST., M.Cs' },
      { identifier: 'DSN003', nama: 'Arwin Putra, M.Kom' },
      { identifier: 'DSN004', nama: 'Mustainul Abdi, SST., M.Kom.' },
      { identifier: 'DSN005', nama: 'Radhiyatammardhiyah, SST., M.Sc.' },
      { identifier: 'DSN006', nama: 'Ghiyalti Novilia, SST, MT' },
      { identifier: 'DSN007', nama: 'Muhammad A Rifai, SE AK, Msc' },
      { identifier: 'DSN008', nama: 'Dra. Jamilah, M.Pd' },
    ];

    for (const d of dosenData) {
      await connection.query(
        `INSERT IGNORE INTO users (identifier, nama, password, role, prodi)
         VALUES (?, ?, ?, 'dosen', 'Teknik Informatika')`,
        [d.identifier, d.nama, defaultPasswordHash]
      );
    }
    console.log(`[3/5] ${dosenData.length} Akun Dosen berhasil diproses (password: 123456).`);

    // C. DATA 25 MAHASISWA TI.3E (5 Mahasiswa per Hari Piket Senin - Jumat)
    const mahasiswaData = [
      // Piket Senin
      { identifier: '2024573010044', nama: 'KAISAN NURWALED', piket: 'Senin' },
      { identifier: '2024573010121', nama: 'M. Fikri Sodri', piket: 'Senin' },
      { identifier: '2024573010086', nama: 'Mirza Feberani', piket: 'Senin' },
      { identifier: '2024573010113', nama: 'MUHAMMAD ALFISYAHRIN MUZHAFFAR', piket: 'Senin' },
      { identifier: '2024573010089', nama: 'Muhammad Aziz', piket: 'Senin' },
      // Piket Selasa
      { identifier: '2024573010124', nama: 'Muhammad Fauzan', piket: 'Selasa' },
      { identifier: '2024573010123', nama: 'Muhammad Hawari', piket: 'Selasa' },
      { identifier: '2024573010062', nama: 'MULIADI TUMANGGER', piket: 'Selasa' },
      { identifier: '2024573010072', nama: 'RAHMAD HIDAYAT', piket: 'Selasa' },
      { identifier: '2024573010032', nama: 'RIDHO RYAN GHIFARI', piket: 'Selasa' },
      // Piket Rabu
      { identifier: '2024573010036', nama: 'RISKI ALFATAH', piket: 'Rabu' },
      { identifier: '2024573010020', nama: 'T.M DZAKY MAULANA', piket: 'Rabu' },
      { identifier: '2024573010051', nama: 'ZAMHARIRA', piket: 'Rabu' },
      { identifier: '2024573010033', nama: 'DESI NABILA SARI', piket: 'Rabu' },
      { identifier: '2024573010003', nama: 'DESWITA NAZWA ARIANI', piket: 'Rabu' },
      // Piket Kamis
      { identifier: '2024573010028', nama: 'DWI IDA RAHMADANI SITUMORANG', piket: 'Kamis' },
      { identifier: '2024573010073', nama: 'FITRI RAMADHANI', piket: 'Kamis' },
      { identifier: '2024573010054', nama: 'JIHAN MAULIDIA', piket: 'Kamis' },
      { identifier: '2024573010006', nama: 'NAILAN ZAKIA', piket: 'Kamis' },
      { identifier: '2024573010001', nama: 'SALWA', piket: 'Kamis' },
      // Piket Jumat
      { identifier: '2024573010046', nama: 'SITI AZZAHRA', piket: 'Jumat' },
      { identifier: '2024573010037', nama: 'SITI HAJAR', piket: 'Jumat' },
      { identifier: '2024573010053', nama: 'SYAKILA ATHAYA AUFA', piket: 'Jumat' },
      { identifier: '2024573010012', nama: 'TANIA ANANDA SARI', piket: 'Jumat' },
      { identifier: '2024573010067', nama: 'WILDANUN HASANAH', piket: 'Jumat' },
    ];

    for (const m of mahasiswaData) {
      // Gunakan ON DUPLICATE KEY UPDATE agar akun mahasiswa TI.3E yang sudah ada
      // (Fauzan, Rahmad, Ridho, Salwa, Zamharira) juga tersinkron kelas 'TI.3E', jadwal piket, dan password '123456'
      await connection.query(
        `INSERT INTO users (identifier, nama, password, role, prodi, semester, kelas, hari_piket)
         VALUES (?, ?, ?, 'mahasiswa', 'Teknik Informatika', 5, 'TI.3E', ?)
         ON DUPLICATE KEY UPDATE
           nama = VALUES(nama),
           password = VALUES(password),
           prodi = VALUES(prodi),
           semester = VALUES(semester),
           kelas = VALUES(kelas),
           hari_piket = VALUES(hari_piket)`,
        [m.identifier, m.nama, defaultPasswordHash, m.piket]
      );
    }

    // Pastikan akun tester (jika ada) juga memiliki kelas 'TI.3E' agar jadwal TI.3E langsung tampil di Dashboard Mobile
    await connection.query(
      `UPDATE users SET kelas = 'TI.3E', prodi = 'Teknik Informatika' WHERE identifier = 'tester'`
    );
    console.log(`[4/5] ${mahasiswaData.length} Akun Mahasiswa TI.3E berhasil di-seed (password: 123456).`);

    // Mapping kode ruangan & identifier dosen -> id database
    const [allRuangan] = await connection.query('SELECT id, kode_ruangan FROM ruangan');
    const ruanganMap = new Map(allRuangan.map((r) => [r.kode_ruangan, r.id]));

    const [allDosen] = await connection.query("SELECT id, identifier FROM users WHERE role = 'dosen'");
    const dosenMap = new Map(allDosen.map((d) => [d.identifier, d.id]));

    // D. DATA JADWAL PBM SEMESTER GASAL TA 2026-2027 KELAS TI.3E (15 Sesi)
    const jadwalData = [
      // Senin
      { hari: 'Senin', mulai: '07:30:00', selesai: '09:10:00', kodeRuang: 'TIK.214', mk: 'Keamanan Jaringan Komputer', dosenCode: 'DSN001' },
      { hari: 'Senin', mulai: '10:20:00', selesai: '12:00:00', kodeRuang: 'TIK.308', mk: 'Sistem Pengambilan Keputusan Dan SIM-SIG', dosenCode: 'DSN002' },
      { hari: 'Senin', mulai: '13:30:00', selesai: '15:10:00', kodeRuang: 'TIK.305', mk: 'Pemrograman Mobile', dosenCode: 'DSN003' },
      // Selasa
      { hari: 'Selasa', mulai: '10:20:00', selesai: '12:00:00', kodeRuang: 'TIK.301', mk: 'Pengolahan Citra Digital', dosenCode: 'DSN004' },
      { hari: 'Selasa', mulai: '13:30:00', selesai: '16:00:00', kodeRuang: 'TIK.106', mk: 'Praktikum Pemrograman Mobile', dosenCode: 'DSN003' },
      { hari: 'Selasa', mulai: '16:20:00', selesai: '18:00:00', kodeRuang: 'TIK.106', mk: 'Praktikum Pemrograman Mobile', dosenCode: 'DSN003' },
      // Rabu
      { hari: 'Rabu', mulai: '07:30:00', selesai: '10:00:00', kodeRuang: 'TIK.101', mk: 'Praktikum Pengolahan Citra Digital', dosenCode: 'DSN004' },
      { hari: 'Rabu', mulai: '13:30:00', selesai: '16:00:00', kodeRuang: 'TIK.307', mk: 'Praktikum Keamanan Jaringan Komputer', dosenCode: 'DSN005' },
      { hari: 'Rabu', mulai: '16:20:00', selesai: '18:00:00', kodeRuang: 'TIK.307', mk: 'Praktikum Keamanan Jaringan Komputer', dosenCode: 'DSN005' },
      // Kamis
      { hari: 'Kamis', mulai: '07:30:00', selesai: '10:00:00', kodeRuang: 'TIK.102', mk: 'Workshop Pengembangan Perangkat Lunak', dosenCode: 'DSN006' },
      { hari: 'Kamis', mulai: '10:20:00', selesai: '12:00:00', kodeRuang: 'TIK.303', mk: 'Rancangan Analisa Algoritma', dosenCode: 'DSN006' },
      { hari: 'Kamis', mulai: '12:00:00', selesai: '12:50:00', kodeRuang: 'TIK.213', mk: 'Statistik dan Probabilitas', dosenCode: 'DSN007' },
      { hari: 'Kamis', mulai: '13:30:00', selesai: '14:20:00', kodeRuang: 'TIK.213', mk: 'Statistik dan Probabilitas', dosenCode: 'DSN007' },
      // Jumat
      { hari: 'Jumat', mulai: '09:10:00', selesai: '10:00:00', kodeRuang: 'TIK.211', mk: 'Bahasa Indonesia', dosenCode: 'DSN008' },
      { hari: 'Jumat', mulai: '10:20:00', selesai: '11:10:00', kodeRuang: 'TIK.211', mk: 'Bahasa Indonesia', dosenCode: 'DSN008' },
    ];

    let insertedJadwalCount = 0;
    for (const j of jadwalData) {
      const ruanganId = ruanganMap.get(j.kodeRuang);
      const dosenId = dosenMap.get(j.dosenCode);

      if (!ruanganId || !dosenId) {
        throw new Error(`Referensi tidak ditemukan untuk jadwal ${j.mk} (${j.kodeRuang} / ${j.dosenCode})`);
      }

      // Cek duplikat berdasarkan hari, jam, kelas, dan mata kuliah
      const [existing] = await connection.query(
        `SELECT id FROM jadwal_kelas
         WHERE hari = ? AND jam_mulai = ? AND jam_selesai = ? AND kelas = 'TI.3E' AND mata_kuliah = ? LIMIT 1`,
        [j.hari, j.mulai, j.selesai, j.mk]
      );

      if (existing.length === 0) {
        await connection.query(
          `INSERT INTO jadwal_kelas (hari, jam_mulai, jam_selesai, kelas, mata_kuliah, ruangan_id, dosen_id)
           VALUES (?, ?, ?, 'TI.3E', ?, ?, ?)`,
          [j.hari, j.mulai, j.selesai, j.mk, ruanganId, dosenId]
        );
        insertedJadwalCount++;
      }
    }

    console.log(`[5/5] Jadwal TI.3E diproses (${insertedJadwalCount} baru ditambahkan, total ${jadwalData.length} sesi).`);
    console.log('=======================================================');
    console.log('SEEDER SELESAI DENGAN SUKSES!');
    console.log('=======================================================');
  } catch (err) {
    console.error('[Error Seeder TI.3E]:', err);
    process.exitCode = 1;
  } finally {
    connection.release();
    process.exit();
  }
}

seedTI3E();
