const express = require('express');
const router = express.Router();
const {
  getAllJadwal,
  getPiketHariIni,
  createJadwal,
  updateJadwal,
  deleteJadwal,
} = require('../controllers/jadwalController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

// GET /api/jadwal/piket - Daftar mahasiswa piket hari ini (atau ?hari=...&kelas=...)
router.get('/piket', verifyToken, getPiketHariIni);

// GET /api/jadwal - Daftar jadwal kelas (?hari=...&kelas=...&dosen_id=...)
router.get('/', verifyToken, getAllJadwal);

// CRUD Jadwal Kelas (Admin only)
router.post('/', verifyToken, authorizeRoles('admin'), createJadwal);
router.put('/:id', verifyToken, authorizeRoles('admin'), updateJadwal);
router.delete('/:id', verifyToken, authorizeRoles('admin'), deleteJadwal);

module.exports = router;
