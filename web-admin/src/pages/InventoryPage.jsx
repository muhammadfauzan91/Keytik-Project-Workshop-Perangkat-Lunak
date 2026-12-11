import React, { useState, useEffect } from 'react';
import api from '../services/api';
import {
  DoorClosed,
  Projector,
  Plus,
  Pencil,
  Trash2,
  AlertCircle,
  CheckCircle2,
  X,
  Search,
  Filter
} from 'lucide-react';

const InventoryPage = () => {
  const [activeTab, setActiveTab] = useState('ruangan'); // 'ruangan' | 'infokus'

  // Data states
  const [ruanganList, setRuanganList] = useState([]);
  const [infokusList, setInfokusList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Filters
  const [ruanganCategoryFilter, setRuanganCategoryFilter] = useState('');
  const [ruanganStatusFilter, setRuanganStatusFilter] = useState('');
  const [infokusStatusFilter, setInfokusStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal State Ruangan
  const [isRuanganModalOpen, setIsRuanganModalOpen] = useState(false);
  const [editingRuangan, setEditingRuangan] = useState(null);
  const [ruanganForm, setRuanganForm] = useState({
    kode_ruangan: '',
    nama_ruangan: '',
    kategori: 'Teori',
    status: 'Tersedia'
  });

  // Modal State Infokus
  const [isInfokusModalOpen, setIsInfokusModalOpen] = useState(false);
  const [editingInfokus, setEditingInfokus] = useState(null);
  const [infokusForm, setInfokusForm] = useState({
    kode_infokus: '',
    merk_model: '',
    status: 'Tersedia'
  });

  // Modal Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'ruangan' | 'infokus', item }

  const fetchData = async () => {
    try {
      setLoading(true);
      setError('');
      const [rRes, iRes] = await Promise.all([
        api.get('/inventory/ruangan'),
        api.get('/inventory/infokus')
      ]);
      setRuanganList(rRes.data.data || []);
      setInfokusList(iRes.data.data || []);
    } catch (err) {
      console.error('Error fetching inventory:', err);
      setError('Gagal memuat data inventaris.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const showNotification = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  // ==========================================
  // HANDLERS RUANGAN
  // ==========================================
  const handleOpenRuanganModal = (ruangan = null) => {
    if (ruangan) {
      setEditingRuangan(ruangan);
      setRuanganForm({
        kode_ruangan: ruangan.kode_ruangan,
        nama_ruangan: ruangan.nama_ruangan,
        kategori: ruangan.kategori,
        status: ruangan.status
      });
    } else {
      setEditingRuangan(null);
      setRuanganForm({
        kode_ruangan: '',
        nama_ruangan: '',
        kategori: 'Teori',
        status: 'Tersedia'
      });
    }
    setIsRuanganModalOpen(true);
  };

  const handleSaveRuangan = async (e) => {
    e.preventDefault();
    try {
      if (editingRuangan) {
        await api.put(`/inventory/ruangan/${editingRuangan.id}`, ruanganForm);
        showNotification(`Ruangan ${ruanganForm.kode_ruangan} berhasil diperbarui.`);
      } else {
        await api.post('/inventory/ruangan', ruanganForm);
        showNotification(`Ruangan baru ${ruanganForm.kode_ruangan} berhasil ditambahkan.`);
      }
      setIsRuanganModalOpen(false);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Gagal menyimpan data ruangan.');
    }
  };

  // ==========================================
  // HANDLERS INFOKUS
  // ==========================================
  const handleOpenInfokusModal = (infokus = null) => {
    if (infokus) {
      setEditingInfokus(infokus);
      setInfokusForm({
        kode_infokus: infokus.kode_infokus,
        merk_model: infokus.merk_model,
        status: infokus.status
      });
    } else {
      setEditingInfokus(null);
      setInfokusForm({
        kode_infokus: '',
        merk_model: '',
        status: 'Tersedia'
      });
    }
    setIsInfokusModalOpen(true);
  };

  const handleSaveInfokus = async (e) => {
    e.preventDefault();
    try {
      if (editingInfokus) {
        await api.put(`/inventory/infokus/${editingInfokus.id}`, infokusForm);
        showNotification(`Infokus ${infokusForm.kode_infokus} berhasil diperbarui.`);
      } else {
        await api.post('/inventory/infokus', infokusForm);
        showNotification(`Infokus ${infokusForm.kode_infokus} berhasil ditambahkan.`);
      }
      setIsInfokusModalOpen(false);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Gagal menyimpan data infokus.');
    }
  };

  // ==========================================
  // HANDLER DELETE
  // ==========================================
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'ruangan') {
        await api.delete(`/inventory/ruangan/${deleteTarget.item.id}`);
        showNotification(`Ruangan ${deleteTarget.item.kode_ruangan} berhasil dihapus.`);
      } else {
        await api.delete(`/inventory/infokus/${deleteTarget.item.id}`);
        showNotification(`Infokus ${deleteTarget.item.kode_infokus} berhasil dihapus.`);
      }
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Gagal menghapus item.');
    }
  };

  // Filtered Ruangan
  const filteredRuangan = ruanganList.filter((r) => {
    const matchCat = !ruanganCategoryFilter || r.kategori === ruanganCategoryFilter;
    const matchStat = !ruanganStatusFilter || r.status === ruanganStatusFilter;
    const matchQuery =
      !searchQuery ||
      r.kode_ruangan.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.nama_ruangan.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchStat && matchQuery;
  });

  // Filtered Infokus
  const filteredInfokus = infokusList.filter((i) => {
    const matchStat = !infokusStatusFilter || i.status === infokusStatusFilter;
    const matchQuery =
      !searchQuery ||
      i.kode_infokus.toLowerCase().includes(searchQuery.toLowerCase()) ||
      i.merk_model.toLowerCase().includes(searchQuery.toLowerCase());
    return matchStat && matchQuery;
  });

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

      {/* Tabs & Search / Actions Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        {/* Tab Buttons */}
        <div className="flex items-center gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800">
          <button
            onClick={() => {
              setActiveTab('ruangan');
              setSearchQuery('');
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'ruangan'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <DoorClosed className="w-4 h-4" />
            <span>Kelola Ruangan (Teori & Lab)</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300">
              {ruanganList.length}
            </span>
          </button>

          <button
            onClick={() => {
              setActiveTab('infokus');
              setSearchQuery('');
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'infokus'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Projector className="w-4 h-4" />
            <span>Kelola Kode Infokus</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300">
              {infokusList.length}
            </span>
          </button>
        </div>

        {/* Action Button */}
        <div>
          {activeTab === 'ruangan' ? (
            <button
              onClick={() => handleOpenRuanganModal()}
              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition shadow-lg shadow-indigo-600/25 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Ruangan Baru</span>
            </button>
          ) : (
            <button
              onClick={() => handleOpenInfokusModal()}
              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition shadow-lg shadow-indigo-600/25 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Infokus Baru</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-900/60 border border-slate-800/80 p-4 rounded-xl text-xs">
        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={activeTab === 'ruangan' ? 'Cari kode / nama ruangan...' : 'Cari kode / merk infokus...'}
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 w-full sm:w-auto">
          {activeTab === 'ruangan' ? (
            <>
              <select
                value={ruanganCategoryFilter}
                onChange={(e) => setRuanganCategoryFilter(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="">Semua Kategori</option>
                <option value="Teori">Kategori: Teori</option>
                <option value="Lab">Kategori: Lab</option>
              </select>

              <select
                value={ruanganStatusFilter}
                onChange={(e) => setRuanganStatusFilter(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="">Semua Status</option>
                <option value="Tersedia">Tersedia</option>
                <option value="Dipinjam">Dipinjam</option>
                <option value="Maintenance">Maintenance</option>
              </select>
            </>
          ) : (
            <select
              value={infokusStatusFilter}
              onChange={(e) => setInfokusStatusFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              <option value="">Semua Status</option>
              <option value="Tersedia">Tersedia</option>
              <option value="Dipinjam">Dipinjam</option>
              <option value="Rusak">Rusak</option>
            </select>
          )}
        </div>
      </div>

      {/* Content View: Tab 1 Ruangan Table */}
      {activeTab === 'ruangan' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-950/60 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3.5 px-6">Kode</th>
                  <th className="py-3.5 px-6">Nama Ruangan</th>
                  <th className="py-3.5 px-6">Kategori</th>
                  <th className="py-3.5 px-6">Hak Akses Peminjam</th>
                  <th className="py-3.5 px-6">Status</th>
                  <th className="py-3.5 px-6 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredRuangan.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-slate-500">
                      Tidak ada data ruangan yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredRuangan.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-4 px-6 font-mono font-semibold text-indigo-400">
                        {r.kode_ruangan}
                      </td>
                      <td className="py-4 px-6 font-medium text-white">
                        {r.nama_ruangan}
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`text-xs px-2.5 py-1 rounded-full font-semibold border ${
                            r.kategori === 'Lab'
                              ? 'bg-purple-500/10 text-purple-400 border-purple-500/30'
                              : 'bg-blue-500/10 text-blue-400 border-blue-500/30'
                          }`}
                        >
                          {r.kategori}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-xs text-slate-400">
                        {r.kategori === 'Lab' ? (
                          <span className="text-amber-400 font-medium">Khusus Dosen</span>
                        ) : (
                          <span className="text-slate-300">Dosen & Mahasiswa</span>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`text-xs px-2.5 py-1 rounded-full font-medium border ${
                            r.status === 'Tersedia'
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                              : r.status === 'Dipinjam'
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                              : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleOpenRuanganModal(r)}
                            className="p-1.5 text-slate-400 hover:text-indigo-400 hover:bg-slate-800 rounded-lg transition"
                            title="Edit Ruangan"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget({ type: 'ruangan', item: r })}
                            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition"
                            title="Hapus Ruangan"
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
      )}

      {/* Content View: Tab 2 Infokus Table */}
      {activeTab === 'infokus' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-950/60 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3.5 px-6">Kode Infokus</th>
                  <th className="py-3.5 px-6">Merk / Model Unit</th>
                  <th className="py-3.5 px-6">Status Ketersediaan</th>
                  <th className="py-3.5 px-6 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredInfokus.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="py-10 text-center text-slate-500">
                      Tidak ada data infokus yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredInfokus.map((inf) => (
                    <tr key={inf.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-4 px-6 font-mono font-semibold text-blue-400">
                        {inf.kode_infokus}
                      </td>
                      <td className="py-4 px-6 font-medium text-white">
                        {inf.merk_model}
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`text-xs px-2.5 py-1 rounded-full font-medium border ${
                            inf.status === 'Tersedia'
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                              : inf.status === 'Dipinjam'
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                              : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                          }`}
                        >
                          {inf.status}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleOpenInfokusModal(inf)}
                            className="p-1.5 text-slate-400 hover:text-indigo-400 hover:bg-slate-800 rounded-lg transition"
                            title="Edit Infokus"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget({ type: 'infokus', item: inf })}
                            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition"
                            title="Hapus Infokus"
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
      )}

      {/* ==========================================
          MODAL RUANGAN (Tambah / Edit)
      ========================================== */}
      {isRuanganModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl relative">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-5">
              <h3 className="font-bold text-white text-base">
                {editingRuangan ? 'Edit Ruangan' : 'Tambah Ruangan Baru'}
              </h3>
              <button
                onClick={() => setIsRuanganModalOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRuangan} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Kode Ruangan</label>
                <input
                  type="text"
                  value={ruanganForm.kode_ruangan}
                  onChange={(e) => setRuanganForm({ ...ruanganForm, kode_ruangan: e.target.value })}
                  placeholder="Contoh: RT-101 / LAB-01"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 uppercase font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Nama Ruangan</label>
                <input
                  type="text"
                  value={ruanganForm.nama_ruangan}
                  onChange={(e) => setRuanganForm({ ...ruanganForm, nama_ruangan: e.target.value })}
                  placeholder="Contoh: Ruang Teori 101 / Lab Komputer"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Kategori Ruangan</label>
                <select
                  value={ruanganForm.kategori}
                  onChange={(e) => setRuanganForm({ ...ruanganForm, kategori: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value="Teori">Teori (Dapat dipinjam Dosen & Mahasiswa)</option>
                  <option value="Lab">Lab (Hanya boleh dipinjam oleh Dosen)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Status Ketersediaan</label>
                <select
                  value={ruanganForm.status}
                  onChange={(e) => setRuanganForm({ ...ruanganForm, status: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value="Tersedia">Tersedia</option>
                  <option value="Dipinjam">Dipinjam</option>
                  <option value="Maintenance">Maintenance</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsRuanganModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-white bg-indigo-600 hover:bg-indigo-500 transition font-medium shadow-md shadow-indigo-600/30"
                >
                  {editingRuangan ? 'Simpan Perubahan' : 'Tambah Ruangan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==========================================
          MODAL INFOKUS (Tambah / Edit)
      ========================================== */}
      {isInfokusModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl relative">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-5">
              <h3 className="font-bold text-white text-base">
                {editingInfokus ? 'Edit Infokus' : 'Tambah Infokus Baru'}
              </h3>
              <button
                onClick={() => setIsInfokusModalOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveInfokus} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Kode Infokus</label>
                <input
                  type="text"
                  value={infokusForm.kode_infokus}
                  onChange={(e) => setInfokusForm({ ...infokusForm, kode_infokus: e.target.value })}
                  placeholder="Contoh: INF-01"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 uppercase font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Merk / Model Unit</label>
                <input
                  type="text"
                  value={infokusForm.merk_model}
                  onChange={(e) => setInfokusForm({ ...infokusForm, merk_model: e.target.value })}
                  placeholder="Contoh: Epson EB-X500 (Unit Lobi A)"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Status Ketersediaan</label>
                <select
                  value={infokusForm.status}
                  onChange={(e) => setInfokusForm({ ...infokusForm, status: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value="Tersedia">Tersedia</option>
                  <option value="Dipinjam">Dipinjam</option>
                  <option value="Rusak">Rusak</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsInfokusModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-white bg-indigo-600 hover:bg-indigo-500 transition font-medium shadow-md shadow-indigo-600/30"
                >
                  {editingInfokus ? 'Simpan Perubahan' : 'Tambah Infokus'}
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
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm p-6 shadow-2xl text-center">
            <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto mb-4 border border-rose-500/20">
              <Trash2 className="w-6 h-6" />
            </div>

            <h3 className="font-bold text-white text-base mb-1">Konfirmasi Penghapusan</h3>
            <p className="text-xs text-slate-400 mb-6">
              Apakah Anda yakin ingin menghapus {deleteTarget.type === 'ruangan' ? 'Ruangan' : 'Infokus'}{' '}
              <span className="font-semibold text-white">
                {deleteTarget.type === 'ruangan'
                  ? deleteTarget.item.kode_ruangan
                  : deleteTarget.item.kode_infokus}
              </span>
              ? Tindakan ini tidak dapat dibatalkan.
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
                Ya, Hapus Data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InventoryPage;
