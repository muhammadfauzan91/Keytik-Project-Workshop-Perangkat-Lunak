const express = require('express');
const router = express.Router();
const {
  getAllRuangan,
  getRuanganById,
  createRuangan,
  updateRuangan,
  deleteRuangan,
  getAllInfokus,
  getInfokusById,
  createInfokus,
  updateInfokus,
  deleteInfokus
} = require('../controllers/inventoryController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

// ==============================
// ROUTES RUANGAN (Teori / Lab)
// ==============================
router.get('/ruangan', verifyToken, getAllRuangan);
router.get('/ruangan/:id', verifyToken, getRuanganById);
router.post('/ruangan', verifyToken, authorizeRoles('admin'), createRuangan);
router.put('/ruangan/:id', verifyToken, authorizeRoles('admin'), updateRuangan);
router.delete('/ruangan/:id', verifyToken, authorizeRoles('admin'), deleteRuangan);

// ==============================
// ROUTES INFOKUS
// ==============================
router.get('/infokus', verifyToken, getAllInfokus);
router.get('/infokus/:id', verifyToken, getInfokusById);
router.post('/infokus', verifyToken, authorizeRoles('admin'), createInfokus);
router.put('/infokus/:id', verifyToken, authorizeRoles('admin'), updateInfokus);
router.delete('/infokus/:id', verifyToken, authorizeRoles('admin'), deleteInfokus);

module.exports = router;
