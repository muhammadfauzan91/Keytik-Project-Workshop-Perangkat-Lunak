const jwt = require('jsonwebtoken');

/**
 * Middleware untuk memverifikasi JWT Token dari header Authorization
 */
const verifyToken = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Akses ditolak. Token tidak disediakan atau format tidak valid (Gunakan: Bearer <token>).'
      });
    }

    const token = authHeader.split(' ')[1];
    const secret = process.env.JWT_SECRET || 'keytik_super_secret_jwt_key_2026_xyz';

    const decoded = jwt.verify(token, secret);
    req.user = decoded; // Menyimpan payload user (id, identifier, nama, role, tingkat, dll)
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Sesi login telah berakhir (Token Expired). Silakan login kembali.'
      });
    }

    return res.status(403).json({
      success: false,
      message: 'Token tidak valid atau telah dimanipulasi.'
    });
  }
};

/**
 * Middleware Role-Based Access Control (RBAC)
 * @param  {...string} roles - Daftar role yang diizinkan (contoh: 'admin', 'dosen', 'mahasiswa')
 */
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Pengguna belum terautentikasi.'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Akses ditolak. Role '${req.user.role}' tidak memiliki izin untuk mengakses resource ini. Diperlukan role: [${roles.join(', ')}].`
      });
    }

    next();
  };
};

module.exports = {
  verifyToken,
  authorizeRoles,
  authorizeRole: authorizeRoles
};
