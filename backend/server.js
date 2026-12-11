const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const { testConnection } = require('./config/db');

// Import Routes
const authRoutes = require('./routes/authRoutes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const qrRoutes = require('./routes/qrRoutes');
const borrowRoutes = require('./routes/borrowRoutes');
const returnRoutes = require('./routes/returnRoutes');
const userRoutes = require('./routes/userRoutes');
const settingsRoutes = require('./routes/settingsRoutes');
const jadwalRoutes = require('./routes/jadwalRoutes');
const jamGantiRoutes = require('./routes/jamGantiRoutes');
const { getPrimaryLocalIP, getLocalIPv4List } = require('./utils/network');
const DiscoveryService = require('./utils/discoveryService');

const app = express();
const PORT = process.env.PORT || 5000;

// Global Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Test koneksi database saat startup
testConnection();

// Root & API Health Check Endpoint
app.get(['/', '/api'], (req, res) => {
  const primaryIp = getPrimaryLocalIP();
  res.status(200).json({
    success: true,
    message: 'KEYTIK REST API - Sistem Peminjaman Kunci Ruangan & Infokus Gedung TIK',
    version: '1.0.0',
    network: {
      primaryIp,
      port: PORT,
      mobileBaseUrl: `http://${primaryIp}:${PORT}/api`
    },
    documentation: {
      auth: '/api/auth/login',
      ruangan: '/api/inventory/ruangan',
      infokus: '/api/inventory/infokus',
      qr: '/api/qr/active',
      borrow: '/api/borrow',
      return: '/api/return',
      jadwal: '/api/jadwal',
      jamGanti: '/api/jam-ganti',
      networkIp: '/api/network-ip'
    }
  });
});

// Endpoint Informasi Jaringan & IP Laptop Dinamis (untuk Web Admin & Mobile App)
app.get('/api/network-ip', (req, res) => {
  const primaryIp = getPrimaryLocalIP();
  const interfaces = getLocalIPv4List();
  res.status(200).json({
    success: true,
    primaryIp,
    port: PORT,
    mobileBaseUrl: `http://${primaryIp}:${PORT}/api`,
    allInterfaces: interfaces
  });
});

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/qr', qrRoutes);
app.use('/api/borrow', borrowRoutes);
app.use('/api/return', returnRoutes);
app.use('/api/users', userRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/jadwal', jadwalRoutes);
app.use('/api/jam-ganti', jamGantiRoutes);

// 404 Handler untuk route yang tidak ditemukan
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route '${req.originalUrl}' dengan method '${req.method}' tidak ditemukan.`
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err.stack || err);
  res.status(500).json({
    success: false,
    message: 'Terjadi kesalahan internal pada server.',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// Jalankan Server & UDP Auto-Discovery Service
app.listen(PORT, '0.0.0.0', () => {
  const primaryIp = getPrimaryLocalIP();
  const interfaces = getLocalIPv4List();

  console.log(`\n=========================================================`);
  console.log(`🚀 KEYTIK REST API BERJALAN & SIAP DIGUNAKAN`);
  console.log(`💻 Local Host      : http://localhost:${PORT}`);
  console.log(`🌐 IP Laptop (LAN) : http://${primaryIp}:${PORT}`);
  console.log(`📱 Base URL Mobile : http://${primaryIp}:${PORT}/api`);
  console.log(`=========================================================`);
  if (interfaces.length > 1) {
    console.log(`ℹ️  Daftar IP Lainnya: ${interfaces.map(i => `${i.interface}: ${i.address}`).join(' | ')}`);
  }
  console.log(`[Config] GPS Geofence Bypass: ${process.env.DEV_BYPASS_GPS === 'true' ? 'AKTIF (Dev Mode)' : 'NONAKTIF (Enforce GPS)'}`);

  // Inisialisasi UDP Discovery Service untuk Mobile App Auto-Detect
  const discovery = new DiscoveryService(PORT);
  discovery.start();
});
