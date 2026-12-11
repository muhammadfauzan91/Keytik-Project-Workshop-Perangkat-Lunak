const { pool } = require('../config/db');

const REGULAR_DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];

/**
 * Mengambil tanggal hari ini format YYYY-MM-DD sesuai WIB (Asia/Jakarta)
 */
const getTodayWibDate = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year').value;
  const m = parts.find((p) => p.type === 'month').value;
  const d = parts.find((p) => p.type === 'day').value;
  return `${y}-${m}-${d}`;
};

/**
 * Mengonversi string tanggal YYYY-MM-DD menjadi nama hari Indonesia
 */
const getIndonesianDayFromDate = (dateStr) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const parsed = new Date(`${dateStr}T12:00:00+07:00`);
  if (isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
  }).format(parsed);
};

/**
 * Normalisasi waktu HH:mm -> HH:mm:00
 */
const normalizeTime = (timeStr) => {
  if (!timeStr) return '';
  const trimmed = String(timeStr).trim();
  if (/^\d{2}:\d{2}$/.test(trimmed)) return `${trimmed}:00`;
  return trimmed;
};

const isValidTimeFormat = (timeStr) => /^\d{2}:\d{2}(:\d{2})?$/.test(String(timeStr || '').trim());

/**
 * Mengecek daftar ID ruangan yang bentrok pada tanggal & rentang jam tertentu
 */
const getConflictingRoomIds = async (tanggal, startTime, endTime) => {
  const hari = getIndonesianDayFromDate(tanggal);
  const occupiedIds = new Set();

  // 1. Cek bentrok dengan jadwal_kelas reguler pada hari yang sama
  if (hari && REGULAR_DAYS.includes(hari)) {
    const [regConflicts] = await pool.query(
      `SELECT DISTINCT ruangan_id
       FROM jadwal_kelas
       WHERE hari = ? AND jam_mulai < ? AND jam_selesai > ?`,
      [hari, endTime, startTime]
    );
    for (const row of regConflicts) {
      occupiedIds.add(row.ruangan_id);
    }
  }

  // 2. Cek bentrok dengan jam_ganti lain yang masih Aktif pada tanggal yang sama
  const [ggConflicts] = await pool.query(
    `SELECT DISTINCT ruangan_id
     FROM jam_ganti
     WHERE tanggal = ? AND status = 'Aktif' AND jam_mulai < ? AND jam_selesai > ?`,
    [tanggal, endTime, startTime]
  );
  for (const row of ggConflicts) {
    occupiedIds.add(row.ruangan_id);
  }

  return { hari, occupiedIds: Array.from(occupiedIds) };
};

/**
 * Query helper mengambil detail jam_ganti lengkap beserta ruangan & dosen
 */
const fetchJamGantiWithJoin = async (
  whereClause = 'WHERE 1=1',
  params = [],
  orderClause = 'ORDER BY g.tanggal ASC, g.jam_mulai ASC'
) => {
  const sql = `
    SELECT
      g.id,
      g.dosen_id,
      u.identifier AS dosen_identifier,
      u.nama AS dosen_nama,
      g.ruangan_id,
      r.kode_ruangan,
      r.nama_ruangan,
      r.kategori AS ruangan_kategori,
      r.status AS ruangan_status,
      g.kelas,
      g.mata_kuliah,
      DATE_FORMAT(g.tanggal, '%Y-%m-%d') AS tanggal,
      TIME_FORMAT(g.jam_mulai, '%H:%i') AS jam_mulai,
      TIME_FORMAT(g.jam_selesai, '%H:%i') AS jam_selesai,
      g.keterangan,
      g.status,
      g.created_at,
      g.updated_at
    FROM jam_ganti g
    JOIN ruangan r ON g.ruangan_id = r.id
    JOIN users u ON g.dosen_id = u.id
    ${whereClause}
    ${orderClause}
  `;
  const [rows] = await pool.query(sql, params);
  return rows;
};

/**
 * Mencari daftar ruangan yang kosong (tidak Maintenance & tidak bentrok jadwal reguler / jam ganti)
 * GET /api/jam-ganti/available-rooms?tanggal=YYYY-MM-DD&jam_mulai=HH:MM&jam_selesai=HH:MM
 * Role: Dosen, Admin
 */
const getAvailableRooms = async (req, res) => {
  try {
    const { tanggal, jam_mulai, jam_selesai } = req.query;

    if (!tanggal || !jam_mulai || !jam_selesai) {
      return res.status(400).json({
        success: false,
        message: 'Parameter tanggal, jam_mulai, dan jam_selesai wajib disertakan.',
      });
    }

    const hari = getIndonesianDayFromDate(tanggal.trim());
    if (!hari) {
      return res.status(400).json({
        success: false,
        message: 'Format tanggal tidak valid. Gunakan format YYYY-MM-DD.',
      });
    }

    if (!isValidTimeFormat(jam_mulai) || !isValidTimeFormat(jam_selesai)) {
      return res.status(400).json({
        success: false,
        message: 'Format jam tidak valid. Gunakan format HH:MM.',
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

    const { occupiedIds } = await getConflictingRoomIds(tanggal.trim(), startTime, endTime);

    let sql = "SELECT id, kode_ruangan, nama_ruangan, kategori, status FROM ruangan WHERE status != 'Maintenance'";
    const params = [];

    if (occupiedIds.length > 0) {
      const placeholders = occupiedIds.map(() => '?').join(', ');
      sql += ` AND id NOT IN (${placeholders})`;
      params.push(...occupiedIds);
    }

    sql += ' ORDER BY kategori ASC, kode_ruangan ASC';

    const [availableRooms] = await pool.query(sql, params);

    return res.status(200).json({
      success: true,
      tanggal: tanggal.trim(),
      hari,
      jam_mulai: startTime.slice(0, 5),
      jam_selesai: endTime.slice(0, 5),
      count: availableRooms.length,
      data: availableRooms,
    });
  } catch (error) {
    console.error('Error saat cek ruangan kosong jam ganti:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memeriksa ruangan kosong.',
      error: error.message,
    });
  }
};

/**
 * Mengajukan Jam Ganti baru (Khusus Dosen)
 * POST /api/jam-ganti
 * Role: Dosen
 */
const createJamGanti = async (req, res) => {
  try {
    const dosenId = req.user.id;
    const { ruangan_id, kelas, mata_kuliah, tanggal, jam_mulai, jam_selesai, keterangan } = req.body;

    if (!ruangan_id || !kelas || !mata_kuliah || !tanggal || !jam_mulai || !jam_selesai) {
      return res.status(400).json({
        success: false,
        message: 'Ruangan, kelas, mata kuliah, tanggal, jam mulai, dan jam selesai wajib diisi.',
      });
    }

    const trimmedDate = String(tanggal).trim();
    const hari = getIndonesianDayFromDate(trimmedDate);
    if (!hari) {
      return res.status(400).json({
        success: false,
        message: 'Format tanggal tidak valid. Gunakan format YYYY-MM-DD.',
      });
    }

    const todayWib = getTodayWibDate();
    if (trimmedDate < todayWib) {
      return res.status(400).json({
        success: false,
        message: `Tanggal pengajuan (${trimmedDate}) tidak boleh lebih awal dari hari ini (${todayWib}).`,
      });
    }

    if (!isValidTimeFormat(jam_mulai) || !isValidTimeFormat(jam_selesai)) {
      return res.status(400).json({
        success: false,
        message: 'Format jam mulai atau jam selesai tidak valid (gunakan HH:MM).',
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

    // 1. Pastikan ruangan ada & tidak Maintenance
    const [ruangRows] = await pool.query(
      'SELECT id, kode_ruangan, nama_ruangan, status FROM ruangan WHERE id = ? LIMIT 1',
      [ruangan_id]
    );
    if (ruangRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Ruangan yang dipilih tidak ditemukan.' });
    }
    if (ruangRows[0].status === 'Maintenance') {
      return res.status(400).json({
        success: false,
        message: `Ruangan ${ruangRows[0].kode_ruangan} sedang dalam status Maintenance.`,
      });
    }

    // 2. Validasi ulang anti-bentrok di server (Jadwal Reguler + Jam Ganti Aktif lain)
    if (REGULAR_DAYS.includes(hari)) {
      const [regOverlap] = await pool.query(
        `SELECT id, kelas, mata_kuliah, TIME_FORMAT(jam_mulai, '%H:%i') AS jm, TIME_FORMAT(jam_selesai, '%H:%i') AS js
         FROM jadwal_kelas
         WHERE ruangan_id = ? AND hari = ? AND jam_mulai < ? AND jam_selesai > ?
         LIMIT 1`,
        [ruangan_id, hari, endTime, startTime]
      );
      if (regOverlap.length > 0) {
        const c = regOverlap[0];
        return res.status(409).json({
          success: false,
          message: `Ruangan ${ruangRows[0].kode_ruangan} bentrok dengan jadwal reguler ${c.mata_kuliah} (${c.kelas}) pada hari ${hari} pukul ${c.jm}-${c.js}.`,
        });
      }
    }

    const [ggOverlap] = await pool.query(
      `SELECT id, kelas, mata_kuliah, TIME_FORMAT(jam_mulai, '%H:%i') AS jm, TIME_FORMAT(jam_selesai, '%H:%i') AS js
       FROM jam_ganti
       WHERE ruangan_id = ? AND tanggal = ? AND status = 'Aktif' AND jam_mulai < ? AND jam_selesai > ?
       LIMIT 1`,
      [ruangan_id, trimmedDate, endTime, startTime]
    );
    if (ggOverlap.length > 0) {
      const c = ggOverlap[0];
      return res.status(409).json({
        success: false,
        message: `Ruangan ${ruangRows[0].kode_ruangan} sudah dipesan untuk jam ganti ${c.mata_kuliah} (${c.kelas}) pada ${trimmedDate} pukul ${c.jm}-${c.js}.`,
      });
    }

    // 3. Simpan pengajuan jam ganti
    const [insertRes] = await pool.query(
      `INSERT INTO jam_ganti (dosen_id, ruangan_id, kelas, mata_kuliah, tanggal, jam_mulai, jam_selesai, keterangan, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Aktif')`,
      [
        dosenId,
        ruangan_id,
        String(kelas).trim(),
        String(mata_kuliah).trim(),
        trimmedDate,
        startTime,
        endTime,
        keterangan ? String(keterangan).trim() : null,
      ]
    );

    const [createdRow] = await fetchJamGantiWithJoin('WHERE g.id = ?', [insertRes.insertId]);

    return res.status(201).json({
      success: true,
      message: `Jam ganti '${mata_kuliah.trim()}' di ruangan ${ruangRows[0].kode_ruangan} berhasil diajukan.`,
      data: createdRow,
    });
  } catch (error) {
    console.error('Error saat mengajukan jam ganti:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal menyimpan pengajuan jam ganti.',
      error: error.message,
    });
  }
};

/**
 * Mengambil daftar jam ganti sesuai role pengguna
 * GET /api/jam-ganti
 */
const getJamGantiList = async (req, res) => {
  try {
    const userRole = req.user.role;
    const userId = req.user.id;
    const todayWib = getTodayWibDate();

    let whereSql = 'WHERE 1=1';
    const params = [];
    let orderSql = 'ORDER BY g.tanggal ASC, g.jam_mulai ASC';

    if (userRole === 'dosen') {
      whereSql += " AND g.dosen_id = ? AND g.tanggal >= ? AND g.status = 'Aktif'";
      params.push(userId, todayWib);
    } else if (userRole === 'mahasiswa') {
      const [userRows] = await pool.query('SELECT kelas FROM users WHERE id = ? LIMIT 1', [userId]);
      const userKelas = (userRows[0]?.kelas || req.user.kelas || '').trim();

      if (!userKelas) {
        return res.status(200).json({
          success: true,
          tanggal_hari_ini: todayWib,
          count: 0,
          data: [],
        });
      }

      whereSql += " AND REPLACE(UPPER(g.kelas), '-', '.') = REPLACE(UPPER(?), '-', '.') AND g.tanggal = ? AND g.status = 'Aktif'";
      params.push(userKelas, todayWib);
    } else {
      // Admin: tampilkan semua, opsional filter query params
      const { status, tanggal, kelas } = req.query;
      if (status) {
        whereSql += ' AND g.status = ?';
        params.push(status);
      }
      if (tanggal) {
        whereSql += ' AND g.tanggal = ?';
        params.push(tanggal);
      }
      if (kelas && kelas.trim().length > 0) {
        whereSql += " AND REPLACE(UPPER(g.kelas), '-', '.') = REPLACE(UPPER(?), '-', '.')";
        params.push(kelas.trim());
      }
      orderSql = "ORDER BY FIELD(g.status, 'Aktif', 'Selesai', 'Dibatalkan'), g.tanggal DESC, g.jam_mulai ASC";
    }

    const rows = await fetchJamGantiWithJoin(whereSql, params, orderSql);

    return res.status(200).json({
      success: true,
      tanggal_hari_ini: todayWib,
      count: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error('Error saat mengambil daftar jam ganti:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil daftar jam ganti.',
      error: error.message,
    });
  }
};

/**
 * Membatalkan pengajuan jam ganti (Dosen pembuat atau Admin)
 * PUT /api/jam-ganti/:id/cancel
 */
const cancelJamGanti = async (req, res) => {
  try {
    const { id } = req.params;
    const userRole = req.user.role;
    const userId = req.user.id;

    const [rows] = await pool.query('SELECT * FROM jam_ganti WHERE id = ? LIMIT 1', [id]);
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Data jam ganti tidak ditemukan.',
      });
    }

    const record = rows[0];

    if (userRole === 'dosen' && record.dosen_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak: Anda hanya dapat membatalkan jam ganti yang Anda ajukan sendiri.',
      });
    }

    if (record.status !== 'Aktif') {
      return res.status(400).json({
        success: false,
        message: `Jam ganti ini tidak dapat dibatalkan karena sudah berstatus '${record.status}'.`,
      });
    }

    await pool.query("UPDATE jam_ganti SET status = 'Dibatalkan' WHERE id = ?", [id]);

    return res.status(200).json({
      success: true,
      message: `Jam ganti '${record.mata_kuliah}' berhasil dibatalkan.`,
    });
  } catch (error) {
    console.error('Error saat membatalkan jam ganti:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal membatalkan jam ganti.',
      error: error.message,
    });
  }
};

module.exports = {
  getAvailableRooms,
  createJamGanti,
  getJamGantiList,
  cancelJamGanti,
};
