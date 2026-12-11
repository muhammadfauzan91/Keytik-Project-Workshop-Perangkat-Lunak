const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

/**
 * Helper untuk mengonversi semester menjadi tingkat:
 * Semester 1 - 2 -> Tingkat 1
 * Semester 3 - 4 -> Tingkat 2
 * Semester 5 - 6 -> Tingkat 3
 * Semester 7 - 8 -> Tingkat 4
 */
const mapSemesterToTingkat = (semester) => {
  const sem = parseInt(semester, 10);
  if (isNaN(sem) || sem <= 0) return null;
  if (sem >= 1 && sem <= 2) return 'Tingkat 1';
  if (sem >= 3 && sem <= 4) return 'Tingkat 2';
  if (sem >= 5 && sem <= 6) return 'Tingkat 3';
  if (sem >= 7 && sem <= 8) return 'Tingkat 4';
  return `Tingkat ${Math.ceil(sem / 2)}`;
};

/**
 * Controller Login NIM / NIP / Username
 * POST /api/auth/login
 */
const login = async (req, res) => {
  try {
    const { identifier, password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'NIM/NIP/Username dan password wajib diisi.'
      });
    }

    // Cari user berdasarkan NIM/NIP/Username
    const [rows] = await pool.query(
      'SELECT id, identifier, nama, password, role, prodi, semester, kelas, no_hp, hari_piket FROM users WHERE identifier = ? LIMIT 1',
      [identifier.trim()]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Kredensial tidak valid. Pengguna tidak ditemukan.'
      });
    }

    const user = rows[0];

    // Verifikasi password dengan bcrypt
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Kredensial tidak valid. Password salah.'
      });
    }

    // Hitung tingkat secara otomatis jika role mahasiswa
    const tingkat = user.role === 'mahasiswa' ? mapSemesterToTingkat(user.semester) : null;

    // Buat payload JWT
    const payload = {
      id: user.id,
      identifier: user.identifier,
      nama: user.nama,
      role: user.role,
      prodi: user.prodi || null,
      semester: user.semester || null,
      kelas: user.kelas || null,
      no_hp: user.no_hp || null,
      hari_piket: user.hari_piket || null,
      tingkat: tingkat
    };

    const token = jwt.sign(
      payload,
      process.env.JWT_SECRET || 'keytik_super_secret_jwt_key_2026_xyz',
      { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
    );

    return res.status(200).json({
      success: true,
      message: 'Login berhasil.',
      data: {
        token,
        user: payload
      }
    });
  } catch (error) {
    console.error('Error saat login:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada server saat login.',
      error: error.message
    });
  }
};

/**
 * Controller Get Profile User Saat Ini
 * GET /api/auth/profile
 */
const getProfile = async (req, res) => {
  try {
    const userId = req.user.id;

    const [rows] = await pool.query(
      'SELECT id, identifier, nama, role, prodi, semester, kelas, no_hp, hari_piket, created_at FROM users WHERE id = ? LIMIT 1',
      [userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pengguna tidak ditemukan.'
      });
    }

    const user = rows[0];
    const tingkat = user.role === 'mahasiswa' ? mapSemesterToTingkat(user.semester) : null;

    return res.status(200).json({
      success: true,
      data: {
        ...user,
        tingkat
      }
    });
  } catch (error) {
    console.error('Error saat mengambil profile:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada server saat mengambil profil pengguna.',
      error: error.message
    });
  }
};

module.exports = {
  login,
  getProfile,
  mapSemesterToTingkat
};
