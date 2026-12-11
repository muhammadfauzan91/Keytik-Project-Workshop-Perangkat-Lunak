const crypto = require('crypto');
const { pool } = require('../config/db');

/**
 * Helper untuk men-generate kode QR acak yang unik
 */
const generateRandomToken = (prefix) => {
  const timestamp = Date.now().toString(36).toUpperCase();
  const randomStr = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `${prefix}-${timestamp}-${randomStr}`;
};

/**
 * Controller Generate Daily QR Token (Admin only)
 * POST /api/qr/generate-daily
 * 
 * Aturan:
 * 1. Nonaktifkan semua token lama (is_active = FALSE)
 * 2. Buat token_pinjam & token_kembali baru untuk hari ini
 */
const generateDailyQR = async (req, res) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // 1. Nonaktifkan semua token QR sebelumnya
    await connection.query('UPDATE qr_tokens SET is_active = FALSE WHERE is_active = TRUE');

    // 2. Generate token baru untuk pinjam & kembali
    const today = new Date().toISOString().slice(0, 10); // Format YYYY-MM-DD
    const tokenPinjam = generateRandomToken('KEYTIK-PINJAM');
    const tokenKembali = generateRandomToken('KEYTIK-KEMBALI');

    const [result] = await connection.query(
      'INSERT INTO qr_tokens (token_pinjam, token_kembali, tanggal, is_active) VALUES (?, ?, ?, TRUE)',
      [tokenPinjam, tokenKembali, today]
    );

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: 'Token QR harian berhasil digenerate dan diaktifkan.',
      data: {
        id: result.insertId,
        tanggal: today,
        token_pinjam: tokenPinjam,
        token_kembali: tokenKembali,
        is_active: true
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error saat generate daily QR:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal membuat token QR harian.',
      error: error.message
    });
  } finally {
    connection.release();
  }
};

/**
 * Controller Mendapatkan Token QR Aktif Saat Ini
 * GET /api/qr/active
 */
const getActiveQR = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, token_pinjam, token_kembali, tanggal, is_active, created_at FROM qr_tokens WHERE is_active = TRUE ORDER BY id DESC LIMIT 1'
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Belum ada QR Token harian yang aktif. Silakan hubungi admin untuk generate token hari ini.'
      });
    }

    return res.status(200).json({
      success: true,
      data: rows[0]
    });
  } catch (error) {
    console.error('Error saat mengambil QR aktif:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data QR aktif.',
      error: error.message
    });
  }
};

module.exports = {
  generateDailyQR,
  getActiveQR
};
