const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { mapSemesterToTingkat } = require('./authController');

/**
 * Controller Mengambil Semua User dengan opsi filter role & search
 * GET /api/users?role=mahasiswa|dosen&search=...
 * Role: Admin
 */
const getAllUsers = async (req, res) => {
  try {
    const { role, search, hari_piket } = req.query;
    let sql = `
      SELECT id, identifier, nama, role, prodi, semester, kelas, no_hp, hari_piket, created_at, updated_at 
      FROM users 
      WHERE 1=1
    `;
    const params = [];

    if (role) {
      sql += ' AND role = ?';
      params.push(role);
    }

    if (hari_piket) {
      sql += ' AND hari_piket = ?';
      params.push(hari_piket);
    }

    if (search) {
      sql += ' AND (identifier LIKE ? OR nama LIKE ? OR prodi LIKE ? OR kelas LIKE ?)';
      const keyword = `%${search.trim()}%`;
      params.push(keyword, keyword, keyword, keyword);
    }

    sql += ' ORDER BY role ASC, identifier ASC';

    const [rows] = await pool.query(sql, params);

    const formattedUsers = rows.map((u) => ({
      ...u,
      tingkat: u.role === 'mahasiswa' ? mapSemesterToTingkat(u.semester) : null
    }));

    return res.status(200).json({
      success: true,
      count: formattedUsers.length,
      data: formattedUsers
    });
  } catch (error) {
    console.error('Error saat mengambil data users:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil data pengguna.',
      error: error.message
    });
  }
};

/**
 * Controller Menambah User Baru (Mahasiswa / Dosen)
 * POST /api/users
 * Role: Admin
 */
const createUser = async (req, res) => {
  try {
    const {
      identifier,
      nim_nip,
      nama,
      nama_lengkap,
      password,
      role = 'mahasiswa',
      prodi,
      semester,
      kelas,
      no_hp,
      hari_piket
    } = req.body;

    const userIdentifier = (identifier || nim_nip || '').trim();
    const userNama = (nama || nama_lengkap || '').trim();

    if (!userIdentifier || !userNama || !password) {
      return res.status(400).json({
        success: false,
        message: 'NIM/NIP, Nama Lengkap, dan Password wajib diisi.'
      });
    }

    if (!['mahasiswa', 'dosen'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Role yang dapat ditambahkan harus 'mahasiswa' atau 'dosen'."
      });
    }

    // Validasi hari piket untuk mahasiswa
    if (role === 'mahasiswa' && hari_piket && !['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Semua Hari'].includes(hari_piket)) {
      return res.status(400).json({
        success: false,
        message: "Hari piket harus salah satu dari: 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Semua Hari'."
      });
    }

    // Cek duplikasi NIM/NIP
    const [existing] = await pool.query('SELECT id FROM users WHERE identifier = ? LIMIT 1', [userIdentifier]);
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: `Pengguna dengan NIM/NIP '${userIdentifier}' sudah terdaftar di sistem.`
      });
    }

    // Hash password dengan bcrypt
    const hashedPassword = await bcrypt.hash(password, 10);
    const parsedSemester = semester ? parseInt(semester, 10) : null;

    const [result] = await pool.query(
      `INSERT INTO users (identifier, nama, password, role, prodi, semester, kelas, no_hp, hari_piket) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userIdentifier,
        userNama,
        hashedPassword,
        role,
        prodi ? prodi.trim() : null,
        parsedSemester,
        kelas ? kelas.trim() : null,
        no_hp ? no_hp.trim() : null,
        role === 'mahasiswa' ? hari_piket || null : null
      ]
    );

    const tingkat = role === 'mahasiswa' ? mapSemesterToTingkat(parsedSemester) : null;

    return res.status(201).json({
      success: true,
      message: `User ${role} '${userNama}' berhasil ditambahkan.`,
      data: {
        id: result.insertId,
        identifier: userIdentifier,
        nama: userNama,
        role,
        prodi: prodi || null,
        semester: parsedSemester,
        kelas: kelas || null,
        no_hp: no_hp || null,
        hari_piket: role === 'mahasiswa' ? hari_piket || null : null,
        tingkat
      }
    });
  } catch (error) {
    console.error('Error saat menambah user:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal menambahkan user baru.',
      error: error.message
    });
  }
};

/**
 * Controller Mengubah Data User (Admin)
 * PUT /api/users/:id
 * Role: Admin
 */
const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      identifier,
      nim_nip,
      nama,
      nama_lengkap,
      password,
      role,
      prodi,
      semester,
      kelas,
      no_hp,
      hari_piket
    } = req.body;

    const [existing] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pengguna tidak ditemukan.'
      });
    }

    const current = existing[0];
    const updatedIdentifier = (identifier || nim_nip || current.identifier).trim();
    const updatedNama = (nama || nama_lengkap || current.nama).trim();
    const updatedRole = role || current.role;
    const updatedProdi = prodi !== undefined ? (prodi ? prodi.trim() : null) : current.prodi;
    const updatedSemester = semester !== undefined ? (semester ? parseInt(semester, 10) : null) : current.semester;
    const updatedKelas = kelas !== undefined ? (kelas ? kelas.trim() : null) : current.kelas;
    const updatedNoHp = no_hp !== undefined ? (no_hp ? no_hp.trim() : null) : current.no_hp;
    const updatedHariPiket = updatedRole === 'mahasiswa' 
      ? (hari_piket !== undefined ? hari_piket : current.hari_piket)
      : null;

    // Cek duplikasi jika identifier berubah
    if (updatedIdentifier !== current.identifier) {
      const [duplicate] = await pool.query('SELECT id FROM users WHERE identifier = ? AND id != ? LIMIT 1', [updatedIdentifier, id]);
      if (duplicate.length > 0) {
        return res.status(409).json({
          success: false,
          message: `NIM/NIP '${updatedIdentifier}' sudah digunakan oleh akun lain.`
        });
      }
    }

    // Jika ada password baru, hash password
    if (password && password.trim().length > 0) {
      const hashedPassword = await bcrypt.hash(password.trim(), 10);
      await pool.query(
        `UPDATE users SET identifier = ?, nama = ?, password = ?, role = ?, prodi = ?, semester = ?, kelas = ?, no_hp = ?, hari_piket = ? WHERE id = ?`,
        [updatedIdentifier, updatedNama, hashedPassword, updatedRole, updatedProdi, updatedSemester, updatedKelas, updatedNoHp, updatedHariPiket, id]
      );
    } else {
      await pool.query(
        `UPDATE users SET identifier = ?, nama = ?, role = ?, prodi = ?, semester = ?, kelas = ?, no_hp = ?, hari_piket = ? WHERE id = ?`,
        [updatedIdentifier, updatedNama, updatedRole, updatedProdi, updatedSemester, updatedKelas, updatedNoHp, updatedHariPiket, id]
      );
    }

    const tingkat = updatedRole === 'mahasiswa' ? mapSemesterToTingkat(updatedSemester) : null;

    return res.status(200).json({
      success: true,
      message: `Data pengguna '${updatedNama}' berhasil diperbarui.`,
      data: {
        id: parseInt(id, 10),
        identifier: updatedIdentifier,
        nama: updatedNama,
        role: updatedRole,
        prodi: updatedProdi,
        semester: updatedSemester,
        kelas: updatedKelas,
        no_hp: updatedNoHp,
        hari_piket: updatedHariPiket,
        tingkat
      }
    });
  } catch (error) {
    console.error('Error saat memperbarui user:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui data pengguna.',
      error: error.message
    });
  }
};

/**
 * Controller Menghapus User
 * DELETE /api/users/:id
 * Role: Admin
 */
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const adminId = req.user.id;

    if (parseInt(id, 10) === adminId) {
      return res.status(400).json({
        success: false,
        message: 'Akses ditolak: Anda tidak dapat menghapus akun admin yang sedang Anda gunakan sendiri.'
      });
    }

    const [existing] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pengguna tidak ditemukan.'
      });
    }

    if (existing[0].role === 'admin') {
      return res.status(400).json({
        success: false,
        message: 'Tidak dapat menghapus sesama akun Administrator.'
      });
    }

    // Cek apakah user sedang memiliki peminjaman yang aktif
    const [activeLoans] = await pool.query(
      "SELECT id FROM transaksi_peminjaman WHERE user_id = ? AND status IN ('Dipinjam', 'Menunggu Verifikasi') LIMIT 1",
      [id]
    );

    if (activeLoans.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Pengguna '${existing[0].nama}' sedang memiliki peminjaman aktif yang belum selesai. Hapus gagal.`
      });
    }

    await pool.query('DELETE FROM users WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: `Pengguna '${existing[0].nama}' (${existing[0].identifier}) berhasil dihapus.`
    });
  } catch (error) {
    console.error('Error saat menghapus user:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal menghapus pengguna.',
      error: error.message
    });
  }
};

/**
 * Controller Pengaturan Profil Admin Sendiri (Ganti Username & Password)
 * PUT /api/users/admin/profile
 * Role: Admin
 */
const updateAdminProfile = async (req, res) => {
  try {
    const adminId = req.user.id;
    const { identifier, nim_nip, nama, nama_lengkap, old_password, new_password } = req.body;

    const [rows] = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [adminId]);
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Akun admin tidak ditemukan.'
      });
    }

    const admin = rows[0];
    const updatedIdentifier = (identifier || nim_nip || admin.identifier).trim();
    const updatedNama = (nama || nama_lengkap || admin.nama).trim();

    // Cek duplikasi username jika diubah
    if (updatedIdentifier !== admin.identifier) {
      const [duplicate] = await pool.query('SELECT id FROM users WHERE identifier = ? AND id != ? LIMIT 1', [updatedIdentifier, adminId]);
      if (duplicate.length > 0) {
        return res.status(409).json({
          success: false,
          message: `Username '${updatedIdentifier}' sudah digunakan oleh pengguna lain.`
        });
      }
    }

    // Jika ingin mengganti password
    if (new_password && new_password.trim().length > 0) {
      if (!old_password) {
        return res.status(400).json({
          success: false,
          message: 'Password lama wajib disertakan untuk verifikasi keamanan saat mengganti password.'
        });
      }

      const isMatch = await bcrypt.compare(old_password, admin.password);
      if (!isMatch) {
        return res.status(400).json({
          success: false,
          message: 'Password lama yang Anda masukkan tidak sesuai.'
        });
      }

      const hashedNewPassword = await bcrypt.hash(new_password.trim(), 10);

      await pool.query(
        'UPDATE users SET identifier = ?, nama = ?, password = ? WHERE id = ?',
        [updatedIdentifier, updatedNama, hashedNewPassword, adminId]
      );
    } else {
      await pool.query(
        'UPDATE users SET identifier = ?, nama = ? WHERE id = ?',
        [updatedIdentifier, updatedNama, adminId]
      );
    }

    return res.status(200).json({
      success: true,
      message: 'Profil Administrator berhasil diperbarui.',
      data: {
        id: adminId,
        identifier: updatedIdentifier,
        nama: updatedNama,
        role: admin.role,
        prodi: admin.prodi
      }
    });
  } catch (error) {
    console.error('Error saat update admin profile:', error);
    return res.status(500).json({
      success: false,
      message: 'Gagal memperbarui profil admin.',
      error: error.message
    });
  }
};

module.exports = {
  getAllUsers,
  createUser,
  updateUser,
  deleteUser,
  updateAdminProfile
};
