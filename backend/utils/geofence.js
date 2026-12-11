/**
 * Geofencing Utility menggunakan Rumus Haversine
 * Menghitung jarak pengguna ke koordinat Lobi Gedung TIK secara Dinamis dari Database
 */

const { pool } = require('../config/db');

/**
 * Konversi derajat ke radian
 */
const toRad = (degrees) => {
  return degrees * (Math.PI / 180);
};

/**
 * Menghitung jarak antara 2 titik koordinat (latitude, longitude) dalam satuan meter menggunakan rumus Haversine
 * @param {number} lat1 
 * @param {number} lon1 
 * @param {number} lat2 
 * @param {number} lon2 
 * @returns {number} Jarak dalam meter (pembulatan 2 desimal)
 */
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371000; // Radius Bumi dalam meter
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return Math.round(distance * 100) / 100;
};

/**
 * Mengambil konfigurasi lokasi aktif secara dinamis dari tabel pengaturan_lokasi
 * @returns {Promise<object>}
 */
const getLocationSettings = async () => {
  try {
    const [rows] = await pool.query(
      'SELECT id, nama_lokasi, latitude, longitude, radius_meter, is_active FROM pengaturan_lokasi ORDER BY id ASC LIMIT 1'
    );
    if (rows && rows.length > 0) {
      return {
        id: rows[0].id,
        nama_lokasi: rows[0].nama_lokasi,
        latitude: parseFloat(rows[0].latitude),
        longitude: parseFloat(rows[0].longitude),
        radius_meter: parseInt(rows[0].radius_meter, 10) || 50,
        is_active: rows[0].is_active === 1 || rows[0].is_active === true
      };
    }
  } catch (error) {
    console.warn('[Geofence] Gagal membaca pengaturan_lokasi dari database, fallback ke environment variable:', error.message);
  }

  // Fallback jika database belum ada atau terjadi kendala query
  return {
    id: 1,
    nama_lokasi: 'Lobi Gedung TIK PNL',
    latitude: parseFloat(process.env.LOBBY_LAT) || 5.120536,
    longitude: parseFloat(process.env.LOBBY_LNG) || 97.156500,
    radius_meter: parseInt(process.env.GEOFENCE_MAX_DISTANCE_METER, 10) || 50,
    is_active: process.env.DEV_BYPASS_GPS !== 'true'
  };
};

/**
 * Validasi apakah posisi pengguna berada di dalam radius Lobi Gedung TIK
 * Membaca koordinat, radius, dan status aktif secara dinamis dari tabel pengaturan_lokasi
 * 
 * @param {number|string} userLat Latitude pengguna
 * @param {number|string} userLng Longitude pengguna
 * @returns {Promise<object>} { isInside: boolean, distance: number, bypassed: boolean, maxAllowed: number, location: object, message: string }
 */
const isWithinLobbyGeofence = async (userLat, userLng) => {
  const settings = await getLocationSettings();

  // Jika saklar is_active dinonaktifkan oleh Admin dari Web Dashboard
  // ATAU jika DEV_BYPASS_GPS=true diaktifkan di .env untuk pengujian lokal
  if (!settings.is_active || process.env.DEV_BYPASS_GPS === 'true') {
    return {
      isInside: true,
      distance: 0,
      bypassed: true,
      maxAllowed: settings.radius_meter,
      location: settings,
      message: 'Validasi geofence GPS dilewati (Mode Bypass / Validasi GPS sedang dinonaktifkan).'
    };
  }

  const parsedLat = parseFloat(userLat);
  const parsedLng = parseFloat(userLng);

  if (isNaN(parsedLat) || isNaN(parsedLng)) {
    return {
      isInside: false,
      distance: null,
      bypassed: false,
      maxAllowed: settings.radius_meter,
      location: settings,
      message: 'Koordinat GPS pengguna (latitude dan longitude) wajib disertakan dan harus berupa angka valid.'
    };
  }

  const distance = calculateDistance(settings.latitude, settings.longitude, parsedLat, parsedLng);
  const isInside = distance <= settings.radius_meter;

  return {
    isInside,
    distance,
    maxAllowed: settings.radius_meter,
    bypassed: false,
    location: settings,
    message: isInside
      ? `Pengguna berada di area ${settings.nama_lokasi} (Jarak: ${distance} m dari titik pusat, maksimal: ${settings.radius_meter} m).`
      : `Lokasi di luar radius! Jarak Anda ${distance} meter dari ${settings.nama_lokasi} (maksimal ${settings.radius_meter} meter).`
  };
};

module.exports = {
  toRad,
  calculateDistance,
  getLocationSettings,
  isWithinLobbyGeofence
};
