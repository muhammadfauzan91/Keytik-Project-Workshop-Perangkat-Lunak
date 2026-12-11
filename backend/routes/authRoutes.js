const express = require('express');
const router = express.Router();
const { login, getProfile } = require('../controllers/authController');
const { verifyToken } = require('../middlewares/authMiddleware');

// POST /api/auth/login
router.post('/login', login);

// GET /api/auth/profile
router.get('/profile', verifyToken, getProfile);

module.exports = router;
