const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/settingsController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');

// GET /api/settings/location - Akses: Authenticated user / Admin
router.get('/location', verifyToken, settingsController.getLocation);

// PUT /api/settings/location - Akses: Khusus Role Admin
router.put('/location', verifyToken, authorizeRoles('admin'), settingsController.updateLocation);

module.exports = router;
