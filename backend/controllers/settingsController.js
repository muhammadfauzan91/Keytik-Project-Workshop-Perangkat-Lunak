const { pool } = require('../config/db');
const { getLocationSettings } = require('../utils/geofence');

/**
 * Mengambil data pengaturan lokasi dan geofencing saat ini
 * GET /api/settings/location
 */
const getLocation = async (req, res) => {
  try {
    const settings = await getLocationSettings();
    return res.status(200).json({
      success: true,
      message: 'Pengaturan lokasi geofencing berhasil diambil.',
      data: settings
    });
  } catch (error) {
    console.error('Error saat mengambil pengaturan lokasi:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil pengaturan lokasi.',
      error: error.message
    });
  }
};

/**
 * Memperbarui pengaturan lokasi dan geofencing
 * PUT /api/settings/location
 * Role: Admin
 */
const updateLocation = async (req, res) => {
  try {
    const { nama_lokasi, latitude, longitude, radius_meter, is_active } = req.body;

    if (latitude === undefined || longitude === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Koordinat Latitude dan Longitude wajib disertakan.'
      });
    }

    const parsedLat = parseFloat(latitude);
    const parsedLng = parseFloat(longitude);

    if (isNaN(parsedLat) || parsedLat < -90 || parsedLat > 90) {
      return res.status(400).json({
        success: false,
        message: 'Nilai Latitude tidak valid (harus berada di antara -90 dan 90).'
      });
    }

    if (isNaN(parsedLng) || parsedLng < -180 || parsedLng > 180) {
      return res.status(400).json({
        success: false,
        message: 'Nilai Longitude tidak valid (harus berada di antara -180 dan 180).'
      });
    }

    const parsedRadius = parseInt(radius_meter, 10);
    if (isNaN(parsedRadius) || parsedRadius <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Radius maksimal harus berupa angka positif dalam satuan meter (misal: 50).'
      });
    }

    const isActiveBool = is_active === true || is_active === 1 || is_active === '1' || is_active === 'true';
    const locName = (nama_lokasi && nama_lokasi.trim().length > 0) ? nama_lokasi.trim() : 'Lobi Gedung TIK PNL';

    // Cek apakah data row 1 sudah ada
    const [existing] = await pool.query('SELECT id FROM pengaturan_lokasi ORDER BY id ASC LIMIT 1');

    if (existing.length > 0) {
      const rowId = existing[0].id;
      await pool.query(
        'UPDATE pengaturan_lokasi SET nama_lokasi = ?, latitude = ?, longitude = ?, radius_meter = ?, is_active = ? WHERE id = ?',
        [locName, parsedLat, parsedLng, parsedRadius, isActiveBool ? 1 : 0, rowId]
      );
    } else {
      await pool.query(
        'INSERT INTO pengaturan_lokasi (nama_lokasi, latitude, longitude, radius_meter, is_active) VALUES (?, ?, ?, ?, ?)',
        [locName, parsedLat, parsedLng, parsedRadius, isActiveBool ? 1 : 0]
      );
    }

    const updatedSettings = await getLocationSettings();

    return res.status(200).json({
      success: true,
      message: 'Pengaturan lokasi geofencing berhasil diperbarui.',
      data: updatedSettings
    });
  } catch (error) {
    console.error('Error saat update pengaturan lokasi:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui pengaturan lokasi.',
      error: error.message
    });
  }
};

module.exports = {
  getLocation,
  updateLocation
};
