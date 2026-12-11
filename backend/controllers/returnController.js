const { pool } = require('../config/db');
const { isWithinLobbyGeofence } = require('../utils/geofence');

/**
 * Helper untuk format menit menjadi string jam & menit
 */
const formatDuration = (minutes) => {
  if (minutes < 60) {
    return `${minutes} menit`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours} jam ${remainingMinutes > 0 ? `${remainingMinutes} menit` : ''}`.trim();
};

/**
 * Scan QR Pengembalian oleh Peminjam
 * Mengubah status transaksi menjadi 'Menunggu Verifikasi'
 * 
 * POST /api/return/scan
 * Body: { token_kembali, transaksi_id, latitude, longitude }
 */
const scanReturnQR = async (req, res) => {
  try {
    const { token_kembali, transaksi_id, latitude, longitude } = req.body;
    const userId = req.user.id;
    const userRole = req.user.role;

    if (!token_kembali || !transaksi_id) {
      return res.status(400).json({
        success: false,
        message: 'Token QR Kembali dan ID Transaksi wajib disertakan.'
      });
    }

    // 1. Validasi Token QR Kembali aktif
    const [qrRows] = await pool.query(
      'SELECT id, token_kembali, is_active FROM qr_tokens WHERE token_kembali = ? AND is_active = TRUE LIMIT 1',
      [token_kembali.trim()]
    );

    if (qrRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Token QR Kembali tidak valid atau sudah kedaluwarsa. Silakan scan QR terbaru di Lobi TIK.'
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

    // 3. Validasi Transaksi Peminjaman
    const [trxRows] = await pool.query(
      'SELECT id, user_id, ruangan_id, infokus_id, status FROM transaksi_peminjaman WHERE id = ? LIMIT 1',
      [transaksi_id]
    );

    if (trxRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Transaksi peminjaman tidak ditemukan.'
      });
    }

    const transaksi = trxRows[0];

    // Pastikan transaksi milik user yang login (kecuali admin)
    if (userRole !== 'admin' && transaksi.user_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak: Anda tidak memiliki izin untuk mengembalikan peminjaman milik pengguna lain.'
      });
    }

    if (transaksi.status === 'Menunggu Verifikasi') {
      return res.status(400).json({
        success: false,
        message: 'Peminjaman ini sudah dalam antrean "Menunggu Verifikasi". Silakan serahkan kunci fisik ke meja admin.'
      });
    }

    if (transaksi.status === 'Selesai') {
      return res.status(400).json({
        success: false,
        message: 'Transaksi peminjaman ini sudah selesai.'
      });
    }

    if (transaksi.status !== 'Dipinjam') {
      return res.status(400).json({
        success: false,
        message: `Tidak dapat memproses pengembalian dengan status transaksi saat ini: '${transaksi.status}'.`
      });
    }

    // 4. Update status transaksi menjadi 'Menunggu Verifikasi' dan catat waktu kembali sementara
    await pool.query(
      "UPDATE transaksi_peminjaman SET status = 'Menunggu Verifikasi', waktu_kembali = NOW() WHERE id = ?",
      [transaksi_id]
    );

    return res.status(200).json({
      success: true,
      message: 'Scan QR Pengembalian berhasil! Status transaksi kini: "Menunggu Verifikasi". Silakan serahkan kunci dan infokus fisik ke meja admin Lobi TIK untuk diverifikasi.',
      data: {
        transaksi_id: parseInt(transaksi_id, 10),
        status: 'Menunggu Verifikasi',
        geofence: geofenceResult
      }
    });
  } catch (error) {
    console.error('Error saat scan return QR:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memproses QR pengembalian.',
      error: error.message
    });
  }
};

/**
 * Mendapatkan Antrean Pengembalian yang Menunggu Verifikasi Admin
 * GET /api/return/queue
 * Role: Admin
 */
const getVerificationQueue = async (req, res) => {
  try {
    const sql = `
      SELECT 
        t.id, t.waktu_pinjam, t.waktu_kembali, t.status, t.keperluan,
        u.id AS user_id, u.identifier AS peminjam_nim_nip, u.nama AS peminjam_nama, u.role AS peminjam_role, u.prodi, u.semester, u.kelas AS peminjam_kelas,
        r.id AS ruangan_id, r.kode_ruangan, r.nama_ruangan, r.kategori,
        i.id AS infokus_id, i.kode_infokus, i.merk_model,
        TIMESTAMPDIFF(MINUTE, t.waktu_pinjam, COALESCE(t.waktu_kembali, NOW())) AS estimasi_durasi_menit
      FROM transaksi_peminjaman t
      JOIN users u ON t.user_id = u.id
      JOIN ruangan r ON t.ruangan_id = r.id
      LEFT JOIN infokus i ON t.infokus_id = i.id
      WHERE t.status = 'Menunggu Verifikasi'
      ORDER BY t.waktu_kembali ASC
    `;

    const [queue] = await pool.query(sql);

    const formattedQueue = queue.map((item) => ({
      ...item,
      estimasi_durasi: formatDuration(Math.max(0, item.estimasi_durasi_menit || 0))
    }));

    return res.status(200).json({
      success: true,
      count: formattedQueue.length,
      data: formattedQueue
    });
  } catch (error) {
    console.error('Error saat mengambil antrean verifikasi:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil antrean verifikasi pengembalian.',
      error: error.message
    });
  }
};

/**
 * Verifikasi Pengembalian oleh Admin
 * 1. Hitung total_durasi
 * 2. Ubah status ruangan menjadi 'Tersedia'
 * 3. Ubah status infokus menjadi 'Tersedia' (jika ada)
 * 4. Ubah status transaksi menjadi 'Selesai'
 * 
 * POST /api/return/verify/:id
 * Role: Admin
 */
const verifyReturn = async (req, res) => {
  const { id } = req.params;
  const adminId = req.user.id;
  const adminNama = req.user.nama;

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Lock baris transaksi dengan FOR UPDATE
    const [trxRows] = await connection.query(
      `SELECT 
        id, user_id, ruangan_id, infokus_id, waktu_pinjam, waktu_kembali, status 
       FROM transaksi_peminjaman 
       WHERE id = ? FOR UPDATE`,
      [id]
    );

    if (trxRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: 'Transaksi peminjaman tidak ditemukan.'
      });
    }

    const transaksi = trxRows[0];

    // Pastikan status adalah 'Menunggu Verifikasi' atau 'Dipinjam' (jika admin menyelesaikan langsung)
    if (transaksi.status === 'Selesai') {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: 'Transaksi ini sudah selesai sebelumnya.'
      });
    }

    // 2. Hitung total durasi peminjaman dalam satuan menit
    const pinjamTime = new Date(transaksi.waktu_pinjam).getTime();
    const kembaliTime = transaksi.waktu_kembali ? new Date(transaksi.waktu_kembali).getTime() : Date.now();
    const durationMinutes = Math.max(1, Math.round((kembaliTime - pinjamTime) / (1000 * 60)));

    // 3. Update status Ruangan kembali menjadi 'Tersedia'
    await connection.query(
      "UPDATE ruangan SET status = 'Tersedia' WHERE id = ?",
      [transaksi.ruangan_id]
    );

    // 4. Update status Infokus kembali menjadi 'Tersedia' jika ada
    if (transaksi.infokus_id) {
      await connection.query(
        "UPDATE infokus SET status = 'Tersedia' WHERE id = ?",
        [transaksi.infokus_id]
      );
    }

    // 5. Update transaksi: status 'Selesai', waktu_kembali, total_durasi, verified_by, verified_at
    await connection.query(
      `UPDATE transaksi_peminjaman 
       SET status = 'Selesai', 
           waktu_kembali = COALESCE(waktu_kembali, NOW()), 
           total_durasi = ?, 
           verified_by = ?, 
           verified_at = NOW() 
       WHERE id = ?`,
      [durationMinutes, adminId, id]
    );

    const [updatedTrxRows] = await connection.query(
      'SELECT waktu_pinjam, waktu_kembali FROM transaksi_peminjaman WHERE id = ? LIMIT 1',
      [id]
    );
    const updatedTrx = updatedTrxRows[0] || {};

    await connection.commit();

    return res.status(200).json({
      success: true,
      message: 'Verifikasi pengembalian berhasil. Kunci Ruangan dan Infokus telah dikembalikan dan kini berstatus "Tersedia".',
      data: {
        transaksi_id: parseInt(id, 10),
        status: 'Selesai',
        waktu_pinjam: updatedTrx.waktu_pinjam || transaksi.waktu_pinjam,
        waktu_kembali: updatedTrx.waktu_kembali || transaksi.waktu_kembali,
        total_durasi_menit: durationMinutes,
        total_durasi_formatted: formatDuration(durationMinutes),
        verified_by: {
          id: adminId,
          nama: adminNama
        }
      }
    });
  } catch (error) {
    await connection.rollback();
    console.error('Error saat verifikasi pengembalian oleh admin:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memverifikasi pengembalian.',
      error: error.message
    });
  } finally {
    connection.release();
  }
};

module.exports = {
  scanReturnQR,
  getVerificationQueue,
  verifyReturn
};
