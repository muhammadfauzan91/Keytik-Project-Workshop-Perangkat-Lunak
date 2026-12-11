const { pool } = require('../config/db');

// ==========================================
// CRUD RUANGAN (Kategori: Teori / Lab)
// ==========================================

/**
 * Mendapatkan semua ruangan dengan opsi filter kategori dan status
 * GET /api/inventory/ruangan?kategori=Teori|Lab&status=Tersedia|Dipinjam|Maintenance
 */
const getAllRuangan = async (req, res) => {
  try {
    const { kategori, status } = req.query;
    let sql = 'SELECT * FROM ruangan WHERE 1=1';
    const params = [];

    if (kategori) {
      sql += ' AND kategori = ?';
      params.push(kategori);
    }

    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }

    sql += ' ORDER BY kategori ASC, kode_ruangan ASC';

    const [ruangan] = await pool.query(sql, params);

    return res.status(200).json({
      success: true,
      count: ruangan.length,
      data: ruangan
    });
  } catch (error) {
    console.error('Error saat mengambil data ruangan:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data ruangan.',
      error: error.message
    });
  }
};

/**
 * Mendapatkan detail ruangan berdasarkan ID
 * GET /api/inventory/ruangan/:id
 */
const getRuanganById = async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await pool.query('SELECT * FROM ruangan WHERE id = ? LIMIT 1', [id]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Ruangan tidak ditemukan.'
      });
    }

    return res.status(200).json({
      success: true,
      data: rows[0]
    });
  } catch (error) {
    console.error('Error saat mengambil detail ruangan:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil detail ruangan.',
      error: error.message
    });
  }
};

/**
 * Membuat ruangan baru (Admin only)
 * POST /api/inventory/ruangan
 */
const createRuangan = async (req, res) => {
  try {
    const { kode_ruangan, nama_ruangan, kategori, status = 'Tersedia' } = req.body;

    if (!kode_ruangan || !nama_ruangan || !kategori) {
      return res.status(400).json({
        success: false,
        message: 'Kode ruangan, nama ruangan, dan kategori (Teori/Lab) wajib diisi.'
      });
    }

    if (!['Teori', 'Lab'].includes(kategori)) {
      return res.status(400).json({
        success: false,
        message: "Kategori ruangan harus 'Teori' atau 'Lab'."
      });
    }

    if (!['Tersedia', 'Dipinjam', 'Maintenance'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status ruangan harus 'Tersedia', 'Dipinjam', atau 'Maintenance'."
      });
    }

    // Cek duplikasi kode ruangan
    const [existing] = await pool.query('SELECT id FROM ruangan WHERE kode_ruangan = ? LIMIT 1', [kode_ruangan]);
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: `Ruangan dengan kode '${kode_ruangan}' sudah ada.`
      });
    }

    const [result] = await pool.query(
      'INSERT INTO ruangan (kode_ruangan, nama_ruangan, kategori, status) VALUES (?, ?, ?, ?)',
      [kode_ruangan.toUpperCase().trim(), nama_ruangan.trim(), kategori, status]
    );

    return res.status(201).json({
      success: true,
      message: 'Ruangan berhasil ditambahkan.',
      data: {
        id: result.insertId,
        kode_ruangan: kode_ruangan.toUpperCase().trim(),
        nama_ruangan: nama_ruangan.trim(),
        kategori,
        status
      }
    });
  } catch (error) {
    console.error('Error saat menambahkan ruangan:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal menambahkan ruangan.',
      error: error.message
    });
  }
};

/**
 * Memperbarui data ruangan (Admin only)
 * PUT /api/inventory/ruangan/:id
 */
const updateRuangan = async (req, res) => {
  try {
    const { id } = req.params;
    const { kode_ruangan, nama_ruangan, kategori, status } = req.body;

    const [existing] = await pool.query('SELECT * FROM ruangan WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Ruangan tidak ditemukan.'
      });
    }

    const current = existing[0];
    const updatedKode = kode_ruangan ? kode_ruangan.toUpperCase().trim() : current.kode_ruangan;
    const updatedNama = nama_ruangan ? nama_ruangan.trim() : current.nama_ruangan;
    const updatedKategori = kategori || current.kategori;
    const updatedStatus = status || current.status;

    if (!['Teori', 'Lab'].includes(updatedKategori)) {
      return res.status(400).json({
        success: false,
        message: "Kategori ruangan harus 'Teori' atau 'Lab'."
      });
    }

    if (!['Tersedia', 'Dipinjam', 'Maintenance'].includes(updatedStatus)) {
      return res.status(400).json({
        success: false,
        message: "Status ruangan harus 'Tersedia', 'Dipinjam', atau 'Maintenance'."
      });
    }

    // Jika kode ruangan berubah, cek duplikasi
    if (kode_ruangan && updatedKode !== current.kode_ruangan) {
      const [duplicate] = await pool.query('SELECT id FROM ruangan WHERE kode_ruangan = ? AND id != ? LIMIT 1', [updatedKode, id]);
      if (duplicate.length > 0) {
        return res.status(409).json({
          success: false,
          message: `Kode ruangan '${updatedKode}' sudah digunakan oleh ruangan lain.`
        });
      }
    }

    await pool.query(
      'UPDATE ruangan SET kode_ruangan = ?, nama_ruangan = ?, kategori = ?, status = ? WHERE id = ?',
      [updatedKode, updatedNama, updatedKategori, updatedStatus, id]
    );

    return res.status(200).json({
      success: true,
      message: 'Data ruangan berhasil diperbarui.',
      data: {
        id: parseInt(id, 10),
        kode_ruangan: updatedKode,
        nama_ruangan: updatedNama,
        kategori: updatedKategori,
        status: updatedStatus
      }
    });
  } catch (error) {
    console.error('Error saat memperbarui ruangan:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui data ruangan.',
      error: error.message
    });
  }
};

/**
 * Menghapus ruangan (Admin only)
 * DELETE /api/inventory/ruangan/:id
 */
const deleteRuangan = async (req, res) => {
  try {
    const { id } = req.params;

    const [existing] = await pool.query('SELECT * FROM ruangan WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Ruangan tidak ditemukan.'
      });
    }

    // Cegah hapus jika sedang berstatus Dipinjam
    if (existing[0].status === 'Dipinjam') {
      return res.status(400).json({
        success: false,
        message: 'Ruangan sedang dalam status dipinjam dan tidak dapat dihapus.'
      });
    }

    await pool.query('DELETE FROM ruangan WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: `Ruangan '${existing[0].nama_ruangan}' (${existing[0].kode_ruangan}) berhasil dihapus.`
    });
  } catch (error) {
    console.error('Error saat menghapus ruangan:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal menghapus ruangan.',
      error: error.message
    });
  }
};

// ==========================================
// CRUD INFOKUS
// ==========================================

/**
 * Mendapatkan semua data infokus dengan opsi filter status
 * GET /api/inventory/infokus?status=Tersedia|Dipinjam|Rusak
 */
const getAllInfokus = async (req, res) => {
  try {
    const { status } = req.query;
    let sql = 'SELECT * FROM infokus WHERE 1=1';
    const params = [];

    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }

    sql += ' ORDER BY kode_infokus ASC';

    const [infokus] = await pool.query(sql, params);

    return res.status(200).json({
      success: true,
      count: infokus.length,
      data: infokus
    });
  } catch (error) {
    console.error('Error saat mengambil data infokus:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data infokus.',
      error: error.message
    });
  }
};

/**
 * Mendapatkan detail infokus berdasarkan ID
 * GET /api/inventory/infokus/:id
 */
const getInfokusById = async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await pool.query('SELECT * FROM infokus WHERE id = ? LIMIT 1', [id]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Infokus tidak ditemukan.'
      });
    }

    return res.status(200).json({
      success: true,
      data: rows[0]
    });
  } catch (error) {
    console.error('Error saat mengambil detail infokus:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil detail infokus.',
      error: error.message
    });
  }
};

/**
 * Menambahkan infokus baru (Admin only)
 * POST /api/inventory/infokus
 */
const createInfokus = async (req, res) => {
  try {
    const { kode_infokus, merk_model, status = 'Tersedia' } = req.body;

    if (!kode_infokus || !merk_model) {
      return res.status(400).json({
        success: false,
        message: 'Kode infokus dan merk/model wajib diisi.'
      });
    }

    if (!['Tersedia', 'Dipinjam', 'Rusak'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status infokus harus 'Tersedia', 'Dipinjam', atau 'Rusak'."
      });
    }

    // Cek duplikasi kode infokus
    const [existing] = await pool.query('SELECT id FROM infokus WHERE kode_infokus = ? LIMIT 1', [kode_infokus]);
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: `Infokus dengan kode '${kode_infokus}' sudah ada.`
      });
    }

    const [result] = await pool.query(
      'INSERT INTO infokus (kode_infokus, merk_model, status) VALUES (?, ?, ?)',
      [kode_infokus.toUpperCase().trim(), merk_model.trim(), status]
    );

    return res.status(201).json({
      success: true,
      message: 'Infokus berhasil ditambahkan.',
      data: {
        id: result.insertId,
        kode_infokus: kode_infokus.toUpperCase().trim(),
        merk_model: merk_model.trim(),
        status
      }
    });
  } catch (error) {
    console.error('Error saat menambahkan infokus:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal menambahkan infokus.',
      error: error.message
    });
  }
};

/**
 * Memperbarui data infokus (Admin only)
 * PUT /api/inventory/infokus/:id
 */
const updateInfokus = async (req, res) => {
  try {
    const { id } = req.params;
    const { kode_infokus, merk_model, status } = req.body;

    const [existing] = await pool.query('SELECT * FROM infokus WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Infokus tidak ditemukan.'
      });
    }

    const current = existing[0];
    const updatedKode = kode_infokus ? kode_infokus.toUpperCase().trim() : current.kode_infokus;
    const updatedMerk = merk_model ? merk_model.trim() : current.merk_model;
    const updatedStatus = status || current.status;

    if (!['Tersedia', 'Dipinjam', 'Rusak'].includes(updatedStatus)) {
      return res.status(400).json({
        success: false,
        message: "Status infokus harus 'Tersedia', 'Dipinjam', atau 'Rusak'."
      });
    }

    if (kode_infokus && updatedKode !== current.kode_infokus) {
      const [duplicate] = await pool.query('SELECT id FROM infokus WHERE kode_infokus = ? AND id != ? LIMIT 1', [updatedKode, id]);
      if (duplicate.length > 0) {
        return res.status(409).json({
          success: false,
          message: `Kode infokus '${updatedKode}' sudah digunakan oleh infokus lain.`
        });
      }
    }

    await pool.query(
      'UPDATE infokus SET kode_infokus = ?, merk_model = ?, status = ? WHERE id = ?',
      [updatedKode, updatedMerk, updatedStatus, id]
    );

    return res.status(200).json({
      success: true,
      message: 'Data infokus berhasil diperbarui.',
      data: {
        id: parseInt(id, 10),
        kode_infokus: updatedKode,
        merk_model: updatedMerk,
        status: updatedStatus
      }
    });
  } catch (error) {
    console.error('Error saat memperbarui infokus:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui data infokus.',
      error: error.message
    });
  }
};

/**
 * Menghapus infokus (Admin only)
 * DELETE /api/inventory/infokus/:id
 */
const deleteInfokus = async (req, res) => {
  try {
    const { id } = req.params;

    const [existing] = await pool.query('SELECT * FROM infokus WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Infokus tidak ditemukan.'
      });
    }

    if (existing[0].status === 'Dipinjam') {
      return res.status(400).json({
        success: false,
        message: 'Infokus sedang dalam status dipinjam dan tidak dapat dihapus.'
      });
    }

    await pool.query('DELETE FROM infokus WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: `Infokus '${existing[0].merk_model}' (${existing[0].kode_infokus}) berhasil dihapus.`
    });
  } catch (error) {
    console.error('Error saat menghapus infokus:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal menghapus infokus.',
      error: error.message
    });
  }
};

module.exports = {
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
};
