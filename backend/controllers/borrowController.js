const { pool } = require('../config/db');
const { isWithinLobbyGeofence } = require('../utils/geofence');

/**
 * Helper untuk mendapatkan nama hari saat ini dalam bahasa Indonesia sesuai zona waktu WIB (Asia/Jakarta)
 */
const getTodayIndonesianDay = () => {
  const formatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long'
  });
  return formatter.format(new Date());
};

/**
 * Validasi QR Token Pinjam dan Validasi Geofence GPS Lobi TIK
 * Mengembalikan daftar inventaris yang siap dipinjam sesuai role user
 * 
 * POST /api/borrow/validate-qr
 * Body: { token_pinjam, latitude, longitude }
 */
const validateQRAndGPS = async (req, res) => {
  try {
    const { token_pinjam, latitude, longitude } = req.body;
    const userRole = req.user.role;

    if (!token_pinjam) {
      return res.status(400).json({
        success: false,
        message: 'Token QR Pinjam wajib disertakan.'
      });
    }

    // 1. Validasi Token QR Pinjam aktif
    const [qrRows] = await pool.query(
      'SELECT id, token_pinjam, tanggal, is_active FROM qr_tokens WHERE token_pinjam = ? AND is_active = TRUE LIMIT 1',
      [token_pinjam.trim()]
    );

    if (qrRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Token QR Pinjam tidak valid atau sudah kedaluwarsa. Silakan scan QR terbaru di Lobi TIK.'
      });
    }

    // 2. Validasi Geofence GPS Lobi Gedung TIK (Dinamis dari Database)
    const geofenceResult = await isWithinLobbyGeofence(latitude, longitude);
    if (!geofenceResult.isInside) {
      return res.status(403).json({
        success: false,
        message: geofenceResult.message,
        geofence: geofenceResult
      });
    }

    // 2.5 Validasi Jadwal Piket Mahasiswa (Senin - Jumat)
    let userHariPiket = null;
    const hariIni = getTodayIndonesianDay();

    if (userRole === 'mahasiswa') {
      const [userRows] = await pool.query(
        'SELECT hari_piket FROM users WHERE id = ? LIMIT 1',
        [req.user.id]
      );
      userHariPiket = userRows[0]?.hari_piket;

      if (!userHariPiket) {
        return res.status(403).json({
          success: false,
          message: 'Akses ditolak: Anda belum memiliki jadwal piket yang terdaftar. Silakan hubungi admin.'
        });
      }

      // Jika hari_piket 'Semua Hari' atau akun tester, diizinkan meminjam di setiap hari (termasuk Sabtu & Minggu)
      const isTesterOrAllDays = userHariPiket === 'Semua Hari' || req.user.identifier === 'tester';

      if (!isTesterOrAllDays && userHariPiket !== hariIni) {
        return res.status(403).json({
          success: false,
          message: `Akses ditolak: Jadwal piket Anda hari ${userHariPiket}, bukan hari ini (${hariIni}).`
        });
      }
    }

    // 3. Filter ruangan berdasarkan role:
    // - Mahasiswa: HANYA Ruang Teori yang berstatus 'Tersedia'
    // - Dosen & Admin: Ruang Teori dan Lab yang berstatus 'Tersedia'
    let ruanganSql = "SELECT id, kode_ruangan, nama_ruangan, kategori, status FROM ruangan WHERE status = 'Tersedia'";
    const ruanganParams = [];

    if (userRole === 'mahasiswa') {
      ruanganSql += " AND kategori = 'Teori'";
    }

    ruanganSql += ' ORDER BY kategori ASC, kode_ruangan ASC';

    const [ruanganList] = await pool.query(ruanganSql, ruanganParams);

    // 4. Ambil daftar infokus yang berstatus 'Tersedia'
    const [infokusList] = await pool.query(
      "SELECT id, kode_infokus, merk_model, status FROM infokus WHERE status = 'Tersedia' ORDER BY kode_infokus ASC"
    );

    // 5. Ambil daftar dosen pengajar aktif dari tabel users (role = 'dosen')
    const [dosenList] = await pool.query(
      "SELECT id, identifier, nama FROM users WHERE role = 'dosen' ORDER BY nama ASC"
    );

    return res.status(200).json({
      success: true,
      message: 'Validasi QR Token dan lokasi GPS berhasil.',
      data: {
        user: {
          id: req.user.id,
          nama: req.user.nama,
          role: req.user.role,
          tingkat: req.user.tingkat || null,
          hari_piket: userHariPiket,
          hari_ini: hariIni
        },
        geofence: geofenceResult,
        akses_kategori: userRole === 'mahasiswa' ? ['Teori'] : ['Teori', 'Lab'],
        ruangan_tersedia: ruanganList,
        infokus_tersedia: infokusList,
        dosen_tersedia: dosenList
      }
    });
  } catch (error) {
    console.error('Error saat validasi QR & GPS peminjaman:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat memvalidasi QR Token & GPS.',
      error: error.message
    });
  }
};

/**
 * Submit Peminjaman Ruangan & Infokus
 * Wajib menggunakan MySQL Transaction BEGIN/COMMIT/ROLLBACK dengan FOR UPDATE untuk mencegah double booking
 * 
 * POST /api/borrow
 * Body: { token_pinjam, latitude, longitude, ruangan_id, infokus_id, keperluan }
 */
const submitBorrow = async (req, res) => {
  const { token_pinjam, latitude, longitude, ruangan_id, infokus_id, keperluan } = req.body;
  const userId = req.user.id;
  const userRole = req.user.role;

  // Validasi input awal
  if (!token_pinjam || !ruangan_id) {
    return res.status(400).json({
      success: false,
      message: 'Token QR Pinjam dan ID Ruangan wajib disertakan.'
    });
  }

  // 1. Validasi Token QR Pinjam
  const [qrRows] = await pool.query(
    'SELECT id, token_pinjam, is_active FROM qr_tokens WHERE token_pinjam = ? AND is_active = TRUE LIMIT 1',
    [token_pinjam.trim()]
  );

  if (qrRows.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Token QR Pinjam tidak valid atau sudah kedaluwarsa.'
    });
  }

  // 2. Validasi Geofence GPS Lobi Gedung TIK (Dinamis dari Database)
  const geofenceResult = await isWithinLobbyGeofence(latitude, longitude);
  if (!geofenceResult.isInside) {
    return res.status(403).json({
      success: false,
      message: geofenceResult.message,
      geofence: geofenceResult
    });
  }

  // 2.5 Validasi Jadwal Piket Mahasiswa (Senin - Jumat)
  if (userRole === 'mahasiswa') {
    const [userRows] = await pool.query(
      'SELECT hari_piket FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    const hariPiket = userRows[0]?.hari_piket;
    const hariIni = getTodayIndonesianDay();

    if (!hariPiket) {
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak: Anda belum memiliki jadwal piket yang terdaftar. Silakan hubungi admin.'
      });
    }

    // Jika hari_piket 'Semua Hari' atau akun tester, diizinkan meminjam di setiap hari (termasuk Sabtu & Minggu)
    const isTesterOrAllDays = hariPiket === 'Semua Hari' || req.user.identifier === 'tester';

    if (!isTesterOrAllDays && hariPiket !== hariIni) {
      return res.status(403).json({
        success: false,
        message: `Akses ditolak: Jadwal piket Anda hari ${hariPiket}, bukan hari ini (${hariIni}).`
      });
    }
  }

  // 3. Cek apakah user masih memiliki transaksi peminjaman aktif yang belum selesai
  const [activeLoans] = await pool.query(
    "SELECT id, status FROM transaksi_peminjaman WHERE user_id = ? AND status IN ('Dipinjam', 'Menunggu Verifikasi') LIMIT 1",
    [userId]
  );

  if (activeLoans.length > 0) {
    return res.status(400).json({
      success: false,
      message: `Anda masih memiliki transaksi peminjaman aktif dengan status '${activeLoans[0].status}'. Harap kembalikan terlebih dahulu sebelum meminjam kembali.`
    });
  }

  // 4. MEMULAI TRANSAKSI MYSQL UNTUK MENCEGAH RACE CONDITION / DOUBLE BOOKING
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Lock baris ruangan dengan FOR UPDATE
    const [ruanganRows] = await connection.query(
      'SELECT id, kode_ruangan, nama_ruangan, kategori, status FROM ruangan WHERE id = ? FOR UPDATE',
      [ruangan_id]
    );

    if (ruanganRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Ruangan yang dipilih tidak ditemukan.'
      });
    }

    const ruangan = ruanganRows[0];

    // Cek apakah ruangan masih berstatus 'Tersedia'
    if (ruangan.status !== 'Tersedia') {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: `Ruangan '${ruangan.nama_ruangan}' (${ruangan.kode_ruangan}) tidak tersedia (Status: ${ruangan.status}). Double booking dicegah.`
      });
    }

    // Role-based rule: Mahasiswa hanya boleh meminjam kategori Teori
    if (userRole === 'mahasiswa' && ruangan.kategori === 'Lab') {
      await connection.rollback();
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak: Mahasiswa hanya diizinkan meminjam Ruang Teori. Peminjaman Ruang Laboratorium harus dilakukan oleh Dosen.'
      });
    }

    // Lock baris infokus jika infokus_id disertakan
    let infokus = null;
    if (infokus_id) {
      const [infokusRows] = await connection.query(
        'SELECT id, kode_infokus, merk_model, status FROM infokus WHERE id = ? FOR UPDATE',
        [infokus_id]
      );

      if (infokusRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({
          success: false,
          message: 'Infokus yang dipilih tidak ditemukan.'
        });
      }

      infokus = infokusRows[0];

      if (infokus.status !== 'Tersedia') {
        await connection.rollback();
        return res.status(409).json({
          success: false,
          message: `Infokus '${infokus.merk_model}' (${infokus.kode_infokus}) tidak tersedia (Status: ${infokus.status}). Double booking dicegah.`
        });
      }
    }

    // Insert ke transaksi_peminjaman
    const [insertResult] = await connection.query(
      `INSERT INTO transaksi_peminjaman 
        (user_id, ruangan_id, infokus_id, waktu_pinjam, status, keperluan) 
       VALUES (?, ?, ?, NOW(), 'Dipinjam', ?)`,
      [userId, ruangan_id, infokus_id || null, keperluan ? keperluan.trim() : null]
    );

    // Update status ruangan menjadi 'Dipinjam'
    await connection.query(
      "UPDATE ruangan SET status = 'Dipinjam' WHERE id = ?",
      [ruangan_id]
    );

    // Update status infokus menjadi 'Dipinjam' jika ada
    if (infokus_id) {
      await connection.query(
        "UPDATE infokus SET status = 'Dipinjam' WHERE id = ?",
        [infokus_id]
      );
    }

    // Commit transaksi MySQL jika semua operasi berhasil
    await connection.commit();

    return res.status(201).json({
      success: true,
      message: 'Peminjaman berhasil diproses. Kunci/Infokus telah dialokasikan.',
      data: {
        transaksi_id: insertResult.insertId,
        peminjam: {
          id: userId,
          nama: req.user.nama,
          role: req.user.role
        },
        ruangan: {
          id: ruangan.id,
          kode_ruangan: ruangan.kode_ruangan,
          nama_ruangan: ruangan.nama_ruangan,
          kategori: ruangan.kategori
        },
        infokus: infokus ? {
          id: infokus.id,
          kode_infokus: infokus.kode_infokus,
          merk_model: infokus.merk_model
        } : null,
        keperluan: keperluan || null,
        status: 'Dipinjam'
      }
    });
  } catch (error) {
    // Rollback transaksi jika terjadi error
    await connection.rollback();
    console.error('Error pada transaksi submit peminjaman:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memproses peminjaman karena kesalahan database.',
      error: error.message
    });
  } finally {
    // Kembalikan koneksi ke pool
    connection.release();
  }
};

/**
 * Mendapatkan transaksi peminjaman aktif milik pengguna yang sedang login
 * GET /api/borrow/active
 */
const getMyActiveBorrowing = async (req, res) => {
  try {
    const userId = req.user.id;

    const [rows] = await pool.query(
      `SELECT 
        t.id, t.waktu_pinjam, t.waktu_kembali, t.status, t.keperluan,
        r.id AS ruangan_id, r.kode_ruangan, r.nama_ruangan, r.kategori,
        i.id AS infokus_id, i.kode_infokus, i.merk_model
       FROM transaksi_peminjaman t
       JOIN ruangan r ON t.ruangan_id = r.id
       LEFT JOIN infokus i ON t.infokus_id = i.id
       WHERE t.user_id = ? AND t.status IN ('Dipinjam', 'Menunggu Verifikasi')
       ORDER BY t.id DESC`,
      [userId]
    );

    return res.status(200).json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error('Error saat mengambil peminjaman aktif:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data peminjaman aktif.',
      error: error.message
    });
  }
};

/**
 * Riwayat peminjaman user yang login
 * GET /api/borrow/my-history
 */
const getMyBorrowHistory = async (req, res) => {
  try {
    const userId = req.user.id;

    const [rows] = await pool.query(
      `SELECT 
        t.id, t.waktu_pinjam, t.waktu_kembali, t.total_durasi, t.status, t.keperluan, t.verified_at,
        r.kode_ruangan, r.nama_ruangan, r.kategori,
        i.kode_infokus, i.merk_model,
        v.nama AS verifikator_nama
       FROM transaksi_peminjaman t
       JOIN ruangan r ON t.ruangan_id = r.id
       LEFT JOIN infokus i ON t.infokus_id = i.id
       LEFT JOIN users v ON t.verified_by = v.id
       WHERE t.user_id = ?
       ORDER BY t.id DESC`,
      [userId]
    );

    return res.status(200).json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error('Error saat mengambil riwayat peminjaman:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil riwayat peminjaman.',
      error: error.message
    });
  }
};

/**
 * Mendapatkan seluruh transaksi peminjaman (Admin only)
 * GET /api/borrow/all?status=Dipinjam|Menunggu Verifikasi|Selesai
 */
const getAllBorrowings = async (req, res) => {
  try {
    const { status } = req.query;
    let sql = `
      SELECT 
        t.id, t.waktu_pinjam, t.waktu_kembali, t.total_durasi, t.status, t.keperluan, t.verified_at,
        u.id AS user_id, u.identifier, u.nama AS user_nama, u.role, u.prodi, u.semester, u.kelas,
        r.id AS ruangan_id, r.kode_ruangan, r.nama_ruangan, r.kategori,
        i.id AS infokus_id, i.kode_infokus, i.merk_model,
        v.nama AS verifikator_nama
      FROM transaksi_peminjaman t
      JOIN users u ON t.user_id = u.id
      JOIN ruangan r ON t.ruangan_id = r.id
      LEFT JOIN infokus i ON t.infokus_id = i.id
      LEFT JOIN users v ON t.verified_by = v.id
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      sql += ' AND t.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY t.waktu_pinjam DESC, t.id DESC';

    const [rows] = await pool.query(sql, params);

    return res.status(200).json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error('Error saat mengambil semua data peminjaman:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil daftar peminjaman.',
      error: error.message
    });
  }
};

/**
 * Mengambil daftar dosen aktif untuk dropdown pilihan peminjam
 * GET /api/borrow/dosen
 */
const getDosenList = async (req, res) => {
  try {
    const [dosenList] = await pool.query(
      "SELECT id, identifier, nama FROM users WHERE role = 'dosen' ORDER BY nama ASC"
    );
    return res.status(200).json({
      success: true,
      message: 'Daftar dosen berhasil diambil.',
      data: dosenList
    });
  } catch (error) {
    console.error('Error saat mengambil daftar dosen:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil daftar dosen.',
      error: error.message
    });
  }
};

module.exports = {
  validateQRAndGPS,
  submitBorrow,
  getMyActiveBorrowing,
  getMyBorrowHistory,
  getAllBorrowings,
  getDosenList
};
