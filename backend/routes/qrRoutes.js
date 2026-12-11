const express = require('express');
const router = express.Router();
const { generateDailyQR, getActiveQR } = require('../controllers/qrController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

// POST /api/qr/generate-daily (Admin only)
router.post('/generate-daily', verifyToken, authorizeRoles('admin'), generateDailyQR);

// GET /api/qr/active (Semua user terautentikasi dapat melihat token aktif)
router.get('/active', verifyToken, getActiveQR);

module.exports = router;
