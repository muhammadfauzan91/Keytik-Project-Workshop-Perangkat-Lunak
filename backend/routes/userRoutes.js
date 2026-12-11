const express = require('express');
const router = express.Router();
const {
  getAllUsers,
  createUser,
  updateUser,
  deleteUser,
  updateAdminProfile
} = require('../controllers/userController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

// Semua route di bawah ini diproteksi untuk Admin
router.use(verifyToken);
router.use(authorizeRoles('admin'));

// Route update profil admin diletakkan sebelum route parameterized /:id
router.put('/admin/profile', updateAdminProfile);

// CRUD User (Mahasiswa & Dosen)
router.get('/', getAllUsers);
router.post('/', createUser);
router.put('/:id', updateUser);
router.delete('/:id', deleteUser);

module.exports = router;
