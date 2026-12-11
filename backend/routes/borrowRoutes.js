const express = require('express');
const router = express.Router();
const {
  validateQRAndGPS,
  submitBorrow,
  getMyActiveBorrowing,
  getMyBorrowHistory,
  getAllBorrowings,
  getDosenList
} = require('../controllers/borrowController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

// Ambil daftar dosen aktif untuk pilihan peminjam
// GET /api/borrow/dosen
router.get('/dosen', verifyToken, getDosenList);

// Validasi QR dan Geofence GPS sebelum form peminjaman
// POST /api/borrow/validate-qr
router.post('/validate-qr', verifyToken, validateQRAndGPS);

// Submit peminjaman (menggunakan MySQL Transaction)
// POST /api/borrow
router.post('/', verifyToken, submitBorrow);

// Peminjaman aktif user yang sedang login
// GET /api/borrow/active
router.get('/active', verifyToken, getMyActiveBorrowing);

// Riwayat peminjaman user yang sedang login
// GET /api/borrow/my-history
router.get('/my-history', verifyToken, getMyBorrowHistory);

// Semua data peminjaman (Admin only)
// GET /api/borrow/all
router.get('/all', verifyToken, authorizeRoles('admin'), getAllBorrowings);

module.exports = router;
