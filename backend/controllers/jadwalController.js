const { pool } = require('../config/db');

const VALID_HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];

/**
 * Helper untuk mendapatkan nama hari saat ini sesuai WIB (Asia/Jakarta)
 */
const getTodayIndonesianDay = () => {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
  }).format(new Date());
};

/**
 * Normalisasi format jam (HH:mm -> HH:mm:00)
 */
const normalizeTime = (timeStr) => {
  if (!timeStr) return '';
  const trimmed = String(timeStr).trim();
  if (/^\d{2}:\d{2}$/.test(trimmed)) return `${trimmed}:00`;
  return trimmed;
};

/**
 * Query helper mengambil jadwal lengkap beserta data ruangan & dosen
 */
const fetchJadwalWithJoin = async (whereClause = 'WHERE 1=1', params = []) => {
  const sql = `
    SELECT
      j.id,
      j.hari,
      TIME_FORMAT(j.jam_mulai, '%H:%i') AS jam_mulai,
      TIME_FORMAT(j.jam_selesai, '%H:%i') AS jam_selesai,
      j.kelas,
      j.mata_kuliah,
      j.ruangan_id,
      r.kode_ruangan,
      r.nama_ruangan,
      r.kategori AS ruangan_kategori,
      r.status AS ruangan_status,
      j.dosen_id,
      u.identifier AS dosen_identifier,
      u.nama AS dosen_nama,
      j.created_at,
      j.updated_at
    FROM jadwal_kelas j
    JOIN ruangan r ON j.ruangan_id = r.id
    JOIN users u ON j.dosen_id = u.id
    ${whereClause}
    ORDER BY FIELD(j.hari, 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'), j.jam_mulai ASC
  `;
  const [rows] = await pool.query(sql, params);
  return rows;
};

/**
 * Mengambil seluruh jadwal kelas berbasis RBAC JWT:
 * - role === 'dosen'     -> HANYA jadwal milik dosen yang login (j.dosen_id = req.user.id)
 * - role === 'mahasiswa' -> Filter berdasarkan kelas mahasiswa (j.kelas = user.kelas)
 * - role === 'admin'     -> Semua jadwal (bisa filter ?hari=...&kelas=...&dosen_id=...)
 * GET /api/jadwal
 */
const getAllJadwal = async (req, res) => {
  try {
    const { hari, kelas, dosen_id } = req.query;
    const userRole = req.user.role;
    const userId = req.user.id;

    let whereSql = 'WHERE 1=1';
    const params = [];

    if (hari && VALID_HARI.includes(hari)) {
      whereSql += ' AND j.hari = ?';
      params.push(hari);
    }

    if (userRole === 'dosen') {
      // Wajib memfilter hanya jadwal milik dosen yang sedang login
      whereSql += ' AND j.dosen_id = ?';
      params.push(userId);

      if (kelas && kelas.trim().length > 0) {
        whereSql += " AND REPLACE(UPPER(j.kelas), '-', '.') = REPLACE(UPPER(?), '-', '.')";
        params.push(kelas.trim());
      }
    } else if (userRole === 'mahasiswa') {
      // Ambil kelas terbaru dari database agar selalu sinkron, fallback ke JWT
      const [userRows] = await pool.query('SELECT kelas FROM users WHERE id = ? LIMIT 1', [userId]);
      const userKelas = (userRows[0]?.kelas || req.user.kelas || '').trim();

      if (!userKelas) {
        return res.status(200).json({
          success: true,
          hari_ini: getTodayIndonesianDay(),
          count: 0,
          data: [],
        });
      }

      whereSql += " AND REPLACE(UPPER(j.kelas), '-', '.') = REPLACE(UPPER(?), '-', '.')";
      params.push(userKelas);
    } else {
      // Admin dapat melihat semua jadwal & memfilter lewat query params
      if (kelas && kelas.trim().length > 0) {
        whereSql += " AND REPLACE(UPPER(j.kelas), '-', '.') = REPLACE(UPPER(?), '-', '.')";
        params.push(kelas.trim());
      }

      if (dosen_id) {
        whereSql += ' AND j.dosen_id = ?';
        params.push(dosen_id);
      }
    }

    const rows = await fetchJadwalWithJoin(whereSql, params);

    return res.status(200).json({
      success: true,
      hari_ini: getTodayIndonesianDay(),
      count: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error('Error saat mengambil jadwal kelas:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data jadwal kelas.',
      error: error.message,
    });
  }
};

/**
 * Mengambil daftar mahasiswa piket hari ini (atau berdasarkan query ?hari=...&kelas=...)
 * GET /api/jadwal/piket
 */
const getPiketHariIni = async (req, res) => {
  try {
    const today = getTodayIndonesianDay();
    const targetHari = req.query.hari && req.query.hari.trim() ? req.query.hari.trim() : today;
    const { kelas } = req.query;

    let sql = `
      SELECT id, identifier, nama, kelas, hari_piket
      FROM users
      WHERE role = 'mahasiswa' AND hari_piket = ?
    `;
    const params = [targetHari];

    if (kelas && kelas.trim().length > 0) {
      sql += " AND REPLACE(UPPER(kelas), '-', '.') = REPLACE(UPPER(?), '-', '.')";
      params.push(kelas.trim());
    }

    sql += ' ORDER BY nama ASC';

    const [rows] = await pool.query(sql, params);

    return res.status(200).json({
      success: true,
      hari: targetHari,
      hari_ini: today,
      is_weekend: !VALID_HARI.includes(targetHari),
      count: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error('Error saat mengambil daftar piket mahasiswa:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil daftar mahasiswa piket.',
      error: error.message,
    });
  }
};

/**
 * Membuat jadwal kelas baru (Admin only)
 * POST /api/jadwal
 */
const createJadwal = async (req, res) => {
  try {
    const { hari, jam_mulai, jam_selesai, kelas, mata_kuliah, ruangan_id, dosen_id } = req.body;

    if (!hari || !jam_mulai || !jam_selesai || !kelas || !mata_kuliah || !ruangan_id || !dosen_id) {
      return res.status(400).json({
        success: false,
        message: 'Hari, jam mulai, jam selesai, kelas, mata kuliah, ruangan, dan dosen wajib diisi.',
      });
    }

    if (!VALID_HARI.includes(hari)) {
      return res.status(400).json({
        success: false,
        message: "Hari harus salah satu dari: 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'.",
      });
    }

    const startTime = normalizeTime(jam_mulai);
    const endTime = normalizeTime(jam_selesai);
    if (startTime >= endTime) {
      return res.status(400).json({
        success: false,
        message: 'Jam selesai harus lebih besar daripada jam mulai.',
      });
    }

    // Validasi ruangan & dosen
    const [ruangRows] = await pool.query('SELECT id FROM ruangan WHERE id = ? LIMIT 1', [ruangan_id]);
    if (ruangRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Ruangan tidak ditemukan.' });
    }

    const [dosenRows] = await pool.query("SELECT id FROM users WHERE id = ? AND role = 'dosen' LIMIT 1", [dosen_id]);
    if (dosenRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Dosen pengajar tidak ditemukan.' });
    }

    const [result] = await pool.query(
      `INSERT INTO jadwal_kelas (hari, jam_mulai, jam_selesai, kelas, mata_kuliah, ruangan_id, dosen_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [hari, startTime, endTime, kelas.trim(), mata_kuliah.trim(), ruangan_id, dosen_id]
    );

    const [created] = await fetchJadwalWithJoin('WHERE j.id = ?', [result.insertId]);

    return res.status(201).json({
      success: true,
      message: 'Jadwal kelas berhasil ditambahkan.',
      data: created,
    });
  } catch (error) {
    console.error('Error saat menambahkan jadwal kelas:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal menambahkan jadwal kelas.',
      error: error.message,
    });
  }
};

/**
 * Memperbarui jadwal kelas (Admin only)
 * PUT /api/jadwal/:id
 */
const updateJadwal = async (req, res) => {
  try {
    const { id } = req.params;
    const { hari, jam_mulai, jam_selesai, kelas, mata_kuliah, ruangan_id, dosen_id } = req.body;

    const [existingRows] = await pool.query('SELECT * FROM jadwal_kelas WHERE id = ? LIMIT 1', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Jadwal kelas tidak ditemukan.' });
    }

    const current = existingRows[0];
    const updatedHari = hari || current.hari;
    const updatedStart = jam_mulai ? normalizeTime(jam_mulai) : current.jam_mulai;
    const updatedEnd = jam_selesai ? normalizeTime(jam_selesai) : current.jam_selesai;
    const updatedKelas = kelas !== undefined ? kelas.trim() : current.kelas;
    const updatedMk = mata_kuliah !== undefined ? mata_kuliah.trim() : current.mata_kuliah;
    const updatedRuanganId = ruangan_id || current.ruangan_id;
    const updatedDosenId = dosen_id || current.dosen_id;

    if (!VALID_HARI.includes(updatedHari)) {
      return res.status(400).json({
        success: false,
        message: "Hari harus salah satu dari: 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'.",
      });
    }

    if (String(updatedStart) >= String(updatedEnd)) {
      return res.status(400).json({
        success: false,
        message: 'Jam selesai harus lebih besar daripada jam mulai.',
      });
    }

    const [ruangRows] = await pool.query('SELECT id FROM ruangan WHERE id = ? LIMIT 1', [updatedRuanganId]);
    if (ruangRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Ruangan tidak ditemukan.' });
    }

    const [dosenRows] = await pool.query("SELECT id FROM users WHERE id = ? AND role = 'dosen' LIMIT 1", [updatedDosenId]);
    if (dosenRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Dosen pengajar tidak ditemukan.' });
    }

    await pool.query(
      `UPDATE jadwal_kelas
       SET hari = ?, jam_mulai = ?, jam_selesai = ?, kelas = ?, mata_kuliah = ?, ruangan_id = ?, dosen_id = ?
       WHERE id = ?`,
      [updatedHari, updatedStart, updatedEnd, updatedKelas, updatedMk, updatedRuanganId, updatedDosenId, id]
    );

    const [updated] = await fetchJadwalWithJoin('WHERE j.id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Jadwal kelas berhasil diperbarui.',
      data: updated,
    });
  } catch (error) {
    console.error('Error saat memperbarui jadwal kelas:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui jadwal kelas.',
      error: error.message,
    });
  }
};

/**
 * Menghapus jadwal kelas (Admin only)
 * DELETE /api/jadwal/:id
 */
const deleteJadwal = async (req, res) => {
  try {
    const { id } = req.params;
    const [existingRows] = await pool.query('SELECT id, mata_kuliah FROM jadwal_kelas WHERE id = ? LIMIT 1', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Jadwal kelas tidak ditemukan.' });
    }

    await pool.query('DELETE FROM jadwal_kelas WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: `Jadwal '${existingRows[0].mata_kuliah}' berhasil dihapus.`,
    });
  } catch (error) {
    console.error('Error saat menghapus jadwal kelas:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal menghapus jadwal kelas.',
      error: error.message,
    });
  }
};

module.exports = {
  getAllJadwal,
  getPiketHariIni,
  createJadwal,
  updateJadwal,
  deleteJadwal,
};
