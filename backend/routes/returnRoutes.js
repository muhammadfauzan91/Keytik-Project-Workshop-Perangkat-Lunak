const express = require('express');
const router = express.Router();
const {
  scanReturnQR,
  getVerificationQueue,
  verifyReturn
} = require('../controllers/returnController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

// Scan QR pengembalian oleh user (status menjadi 'Menunggu Verifikasi')
// POST /api/return/scan
router.post('/scan', verifyToken, scanReturnQR);

// Antrean verifikasi pengembalian fisik (Admin only)
// GET /api/return/queue
router.get('/queue', verifyToken, authorizeRoles('admin'), getVerificationQueue);

// Verifikasi pengembalian oleh admin (ubah status ruangan & infokus jadi 'Tersedia', transaksi 'Selesai')
// POST /api/return/verify/:id
router.post('/verify/:id', verifyToken, authorizeRoles('admin'), verifyReturn);

module.exports = router;
