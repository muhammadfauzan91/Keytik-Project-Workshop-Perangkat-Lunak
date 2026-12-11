import React, { useState, useEffect } from 'react';
import api from '../services/api';
import {
  getTingkatFromSemester,
  getKelasOptionsBySemester,
  syncKelasWithSemester
} from '../constants/kelasOptions';
import {
  Users,
  UserPlus,
  Pencil,
  Trash2,
  AlertCircle,
  CheckCircle2,
  X,
  Search,
  Calendar,
  GraduationCap,
  User,
  Phone,
  KeyRound,
  ShieldAlert
} from 'lucide-react';

const HARI_PIKET_LIST = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Semua Hari'];

const UsersPage = () => {
  const [activeTab, setActiveTab] = useState('mahasiswa'); // 'mahasiswa' | 'dosen'
  const [usersList, setUsersList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [piketFilter, setPiketFilter] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    identifier: '',
    nama: '',
    password: '',
    role: 'mahasiswa',
    prodi: 'D4 Teknik Informatika',
    semester: 1,
    kelas: '',
    no_hp: '',
    hari_piket: 'Senin'
  });

  // Delete State
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get(`/users?role=${activeTab}`);
      setUsersList(res.data.data || []);
    } catch (err) {
      console.error('Error fetching users:', err);
      setError(err.response?.data?.message || 'Gagal memuat data pengguna.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [activeTab]);

  const showNotification = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  const handleOpenModal = (user = null) => {
    if (user) {
      const userSem = user.semester || 1;
      setEditingUser(user);
      setFormData({
        identifier: user.identifier || '',
        nama: user.nama || '',
        password: '', // Kosongkan saat edit, diisi jika ingin reset
        role: user.role || activeTab,
        prodi: user.prodi || 'D4 Teknik Informatika',
        semester: userSem,
        kelas: user.role === 'mahasiswa' ? syncKelasWithSemester(userSem, user.kelas) : '',
        no_hp: user.no_hp || '',
        hari_piket: user.hari_piket || 'Senin'
      });
    } else {
      setEditingUser(null);
      setFormData({
        identifier: '',
        nama: '',
        password: 'password123',
        role: activeTab,
        prodi: 'D4 Teknik Informatika',
        semester: 1,
        kelas: activeTab === 'mahasiswa' ? 'TI.1E' : '',
        no_hp: '',
        hari_piket: 'Senin'
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingUser) {
        await api.put(`/users/${editingUser.id}`, formData);
        showNotification(`Data pengguna '${formData.nama}' berhasil diperbarui.`);
      } else {
        await api.post('/users', formData);
        showNotification(`Pengguna baru '${formData.nama}' berhasil ditambahkan.`);
      }
      setIsModalOpen(false);
      fetchUsers();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Gagal menyimpan data pengguna.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/users/${deleteTarget.id}`);
      showNotification(`Pengguna '${deleteTarget.nama}' (${deleteTarget.identifier}) berhasil dihapus.`);
      setDeleteTarget(null);
      fetchUsers();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Gagal menghapus pengguna.');
    }
  };

  // Filter List
  const filteredUsers = usersList.filter((u) => {
    const matchSearch =
      !searchQuery ||
      u.identifier?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.nama?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.kelas?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.prodi?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchPiket = !piketFilter || u.hari_piket === piketFilter;

    return matchSearch && (activeTab === 'mahasiswa' ? matchPiket : true);
  });

  const getPiketBadgeClass = (hari) => {
    switch (hari) {
      case 'Senin':
        return 'bg-blue-500/10 text-blue-400 border-blue-500/30';
      case 'Selasa':
        return 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30';
      case 'Rabu':
        return 'bg-purple-500/10 text-purple-400 border-purple-500/30';
      case 'Kamis':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
      case 'Jumat':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
      default:
        return 'bg-slate-800 text-slate-400 border-slate-700';
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-3 text-emerald-400 text-sm animate-fade-in">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-3 text-rose-400 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Header Tabs & Add Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-sm">
        {/* Tab Buttons */}
        <div className="flex items-center gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800">
          <button
            onClick={() => {
              setActiveTab('mahasiswa');
              setSearchQuery('');
              setPiketFilter('');
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'mahasiswa'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Mahasiswa & Jadwal Piket</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300">
              {activeTab === 'mahasiswa' ? usersList.length : '-'}
            </span>
          </button>

          <button
            onClick={() => {
              setActiveTab('dosen');
              setSearchQuery('');
              setPiketFilter('');
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'dosen'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>Dosen Pengajar</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300">
              {activeTab === 'dosen' ? usersList.length : '-'}
            </span>
          </button>
        </div>

        {/* Add User Button */}
        <button
          onClick={() => handleOpenModal()}
          className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition shadow-lg shadow-indigo-600/25 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>Tambah {activeTab === 'mahasiswa' ? 'Mahasiswa' : 'Dosen'} Baru</span>
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-900/60 border border-slate-800/80 p-4 rounded-xl text-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeTab === 'mahasiswa'
                ? 'Cari NIM, Nama, Kelas, atau Prodi...'
                : 'Cari NIP, Nama Dosen, atau Prodi...'
            }
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {activeTab === 'mahasiswa' && (
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <select
              value={piketFilter}
              onChange={(e) => setPiketFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="">Semua Hari Piket</option>
              {HARI_PIKET_LIST.map((h) => (
                <option key={h} value={h}>
                  Piket: {h}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Users Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950/60 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-6">NIM / NIP</th>
                <th className="py-3.5 px-6">Nama Lengkap</th>
                {activeTab === 'mahasiswa' ? (
                  <>
                    <th className="py-3.5 px-6">Tingkat / Semester</th>
                    <th className="py-3.5 px-6">Kelas</th>
                    <th className="py-3.5 px-6">Hari Piket</th>
                  </>
                ) : (
                  <th className="py-3.5 px-6">Program Studi</th>
                )}
                <th className="py-3.5 px-6">No. WhatsApp / HP</th>
                <th className="py-3.5 px-6 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-normal">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mx-auto mb-2"></div>
                    <span>Memuat data pengguna...</span>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-500">
                    Tidak ada data pengguna yang cocok dengan kriteria filter.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-4 px-6 font-mono text-xs font-bold text-indigo-400">
                      {u.identifier}
                    </td>
                    <td className="py-4 px-6">
                      <div className="font-medium text-white">{u.nama}</div>
                      <div className="text-xs text-slate-400">{u.prodi || '-'}</div>
                    </td>

                    {activeTab === 'mahasiswa' ? (
                      <>
                        <td className="py-4 px-6">
                          <span className="font-semibold text-white">
                            {u.tingkat || `Tingkat ${Math.ceil((u.semester || 1) / 2)}`}
                          </span>
                          <span className="text-xs text-slate-400 block">
                            Semester {u.semester || '-'}
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono border border-slate-700">
                            {u.kelas || '-'}
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          {u.hari_piket ? (
                            <span
                              className={`text-xs px-2.5 py-1 rounded-full font-semibold border ${getPiketBadgeClass(
                                u.hari_piket
                              )}`}
                            >
                              Piket: {u.hari_piket}
                            </span>
                          ) : (
                            <span className="text-xs text-rose-400 italic">Belum diset</span>
                          )}
                        </td>
                      </>
                    ) : (
                      <td className="py-4 px-6 text-slate-300">{u.prodi || '-'}</td>
                    )}

                    <td className="py-4 px-6 text-xs text-slate-300">
                      {u.no_hp ? (
                        <span className="flex items-center gap-1.5 font-mono">
                          <Phone className="w-3 h-3 text-slate-500" />
                          <span>{u.no_hp}</span>
                        </span>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleOpenModal(u)}
                          className="p-1.5 text-slate-400 hover:text-indigo-400 hover:bg-slate-800 rounded-lg transition"
                          title="Edit Pengguna"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(u)}
                          className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition"
                          title="Hapus Pengguna"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ==========================================
          MODAL TAMBAH / EDIT USER
      ========================================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-5">
              <div>
                <h3 className="font-bold text-white text-base">
                  {editingUser
                    ? `Edit Data ${formData.role === 'mahasiswa' ? 'Mahasiswa' : 'Dosen'}`
                    : `Tambah ${formData.role === 'mahasiswa' ? 'Mahasiswa' : 'Dosen'} Baru`}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Lengkapi informasi akun dan penugasan jadwal piket
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {/* Role Selector jika create baru */}
              {!editingUser && (
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Pilih Role Akun *</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setFormData({
                          ...formData,
                          role: 'mahasiswa',
                          kelas: syncKelasWithSemester(formData.semester, formData.kelas)
                        })
                      }
                      className={`py-2 px-3 rounded-xl border text-center font-medium transition cursor-pointer ${
                        formData.role === 'mahasiswa'
                          ? 'bg-indigo-600/20 border-indigo-500 text-indigo-400 font-bold'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      Mahasiswa
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, role: 'dosen' })}
                      className={`py-2 px-3 rounded-xl border text-center font-medium transition cursor-pointer ${
                        formData.role === 'dosen'
                          ? 'bg-indigo-600/20 border-indigo-500 text-indigo-400 font-bold'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      Dosen
                    </button>
                  </div>
                </div>
              )}

              {/* Identifier (NIM / NIP) */}
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {formData.role === 'mahasiswa' ? 'NIM Mahasiswa' : 'NIP Dosen'} *
                </label>
                <input
                  type="text"
                  value={formData.identifier}
                  onChange={(e) => setFormData({ ...formData, identifier: e.target.value })}
                  placeholder={formData.role === 'mahasiswa' ? 'Contoh: 220101001' : 'Contoh: 198501...'}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono"
                  required
                />
              </div>

              {/* Nama Lengkap */}
              <div>
                <label className="block text-slate-300 font-medium mb-1">Nama Lengkap & Gelar *</label>
                <input
                  type="text"
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  placeholder="Contoh: Ahmad Fauzi / Dr. Ir. Budi Santoso, M.Kom"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              {/* Password */}
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {editingUser ? 'Reset Password (Kosongkan jika tidak diubah)' : 'Password Akun *'}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder={editingUser ? '•••••••• (Biarkan kosong jika tetap)' : 'Default: password123'}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono"
                    required={!editingUser}
                  />
                </div>
              </div>

              {/* Program Studi */}
              <div>
                <label className="block text-slate-300 font-medium mb-1">Program Studi</label>
                <select
                  value={formData.prodi}
                  onChange={(e) => setFormData({ ...formData, prodi: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value="Teknik Informatika">Teknik Informatika</option>
                  <option value="D4 Teknik Informatika">D4 Teknik Informatika</option>
                  <option value="D4 Sistem Informasi Bisnis">D4 Sistem Informasi Bisnis</option>
                  <option value="D3 Manajemen Informatika">D3 Manajemen Informatika</option>
                </select>
              </div>

              {/* Khusus Mahasiswa: Semester, Kelas Dinamis, Hari Piket */}
              {formData.role === 'mahasiswa' && (
                <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800/80 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-slate-300 font-medium">Semester (1–8) *</label>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-semibold">
                          Tingkat {getTingkatFromSemester(formData.semester)}
                        </span>
                      </div>
                      <select
                        value={formData.semester}
                        onChange={(e) => {
                          const newSemester = parseInt(e.target.value, 10);
                          setFormData({
                            ...formData,
                            semester: newSemester,
                            kelas: syncKelasWithSemester(newSemester, formData.kelas)
                          });
                        }}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                          <option key={s} value={s}>
                            Semester {s} (Tingkat {getTingkatFromSemester(s)})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-300 font-medium mb-1">
                        Kelas (Tingkat {getTingkatFromSemester(formData.semester)}) *
                      </label>
                      <select
                        value={syncKelasWithSemester(formData.semester, formData.kelas)}
                        onChange={(e) => setFormData({ ...formData, kelas: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500 cursor-pointer font-mono font-semibold"
                        required
                      >
                        {getKelasOptionsBySemester(formData.semester).map((kls) => (
                          <option key={kls} value={kls}>
                            {kls}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1">
                      Jadwal Hari Piket (Senin – Jumat) *
                    </label>
                    <select
                      value={formData.hari_piket}
                      onChange={(e) => setFormData({ ...formData, hari_piket: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500 cursor-pointer font-semibold text-indigo-400"
                    >
                      {HARI_PIKET_LIST.map((h) => (
                        <option key={h} value={h}>
                          Hari Piket: {h}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Mahasiswa hanya diizinkan scan QR pinjam jika hari peminjaman cocok dengan hari piket ini.
                    </p>
                  </div>
                </div>
              )}

              {/* No. WhatsApp / HP */}
              <div>
                <label className="block text-slate-300 font-medium mb-1">Nomor WhatsApp / HP</label>
                <input
                  type="text"
                  value={formData.no_hp}
                  onChange={(e) => setFormData({ ...formData, no_hp: e.target.value })}
                  placeholder="Contoh: 081234567890"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-white bg-indigo-600 hover:bg-indigo-500 transition font-medium shadow-md shadow-indigo-600/30"
                >
                  {editingUser ? 'Simpan Perubahan' : 'Tambah Pengguna'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL KONFIRMASI HAPUS
      ========================================== */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm p-6 shadow-2xl text-center">
            <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto mb-4 border border-rose-500/20">
              <Trash2 className="w-6 h-6" />
            </div>

            <h3 className="font-bold text-white text-base mb-1">Hapus Pengguna</h3>
            <p className="text-xs text-slate-400 mb-6">
              Apakah Anda yakin ingin menghapus akun{' '}
              <span className="font-semibold text-white">
                {deleteTarget.nama} ({deleteTarget.identifier})
              </span>
              ? Tindakan ini akan menghapus akses login pengguna tersebut.
            </p>

            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 transition"
              >
                Batal
              </button>
              <button
                onClick={confirmDelete}
                className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 transition shadow-md shadow-rose-600/30"
              >
                Ya, Hapus Akun
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UsersPage;
