const express = require('express');
const router = express.Router();
const {
  getAvailableRooms,
  createJamGanti,
  getJamGantiList,
  cancelJamGanti,
} = require('../controllers/jamGantiController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

// Semua route jam ganti memerlukan autentikasi JWT
router.use(verifyToken);

// GET /api/jam-ganti/available-rooms - Cek ruangan kosong untuk jam ganti (Dosen & Admin)
router.get('/available-rooms', authorizeRoles('dosen', 'admin'), getAvailableRooms);

// GET /api/jam-ganti - Ambil daftar jam ganti sesuai role (Dosen / Mahasiswa / Admin)
router.get('/', getJamGantiList);

// POST /api/jam-ganti - Ajukan jam ganti baru (KHUSUS Dosen)
router.post('/', authorizeRoles('dosen'), createJamGanti);

// PUT /api/jam-ganti/:id/cancel - Batalkan jam ganti (Dosen pembuat atau Admin)
router.put('/:id/cancel', authorizeRoles('dosen', 'admin'), cancelJamGanti);

module.exports = router;
