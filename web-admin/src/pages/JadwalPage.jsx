import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { ALL_KELAS_GROUPS, normalizeKelasCode } from '../constants/kelasOptions';
import {
  CalendarDays,
  Plus,
  Pencil,
  Trash2,
  AlertCircle,
  CheckCircle2,
  X,
  Search,
  Clock,
  DoorClosed,
  GraduationCap,
  BookOpen,
  CalendarClock,
  Ban
} from 'lucide-react';

const HARI_LIST = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];

const getHariBadgeClass = (hari) => {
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

const getJamGantiStatusBadge = (status) => {
  switch (status) {
    case 'Aktif':
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
    case 'Selesai':
      return 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30';
    case 'Dibatalkan':
      return 'bg-rose-500/10 text-rose-400 border-rose-500/30';
    default:
      return 'bg-slate-800 text-slate-400 border-slate-700';
  }
};

const JadwalPage = () => {
  const [sectionTab, setSectionTab] = useState('reguler'); // 'reguler' | 'jam_ganti'

  const [jadwalList, setJadwalList] = useState([]);
  const [jamGantiList, setJamGantiList] = useState([]);
  const [ruanganList, setRuanganList] = useState([]);
  const [dosenList, setDosenList] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Filters Jadwal Reguler
  const [activeHari, setActiveHari] = useState('Semua');
  const [kelasFilter, setKelasFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Filters Jam Ganti
  const [jamGantiStatusFilter, setJamGantiStatusFilter] = useState('');
  const [jamGantiSearch, setJamGantiSearch] = useState('');
  const [cancelingId, setCancelingId] = useState(null);

  // Modal Tambah/Edit Jadwal Reguler
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    hari: 'Senin',
    jam_mulai: '07:30',
    jam_selesai: '09:10',
    kelas: 'TI.3E',
    mata_kuliah: '',
    ruangan_id: '',
    dosen_id: ''
  });

  // Delete State
  const [deleteTarget, setDeleteTarget] = useState(null);

  const showNotification = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  const fetchAllData = async () => {
    try {
      setLoading(true);
      setError('');
      const [jadwalRes, jamGantiRes, ruanganRes, dosenRes] = await Promise.all([
        api.get('/jadwal'),
        api.get('/jam-ganti'),
        api.get('/inventory/ruangan'),
        api.get('/users?role=dosen')
      ]);

      setJadwalList(jadwalRes.data.data || []);
      setJamGantiList(jamGantiRes.data.data || []);
      setRuanganList(ruanganRes.data.data || []);
      setDosenList(dosenRes.data.data || []);
    } catch (err) {
      console.error('Error fetching jadwal:', err);
      setError(err.response?.data?.message || 'Gagal memuat data jadwal kelas.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const handleOpenModal = (item = null) => {
    if (item) {
      setEditingItem(item);
      setFormData({
        hari: item.hari,
        jam_mulai: item.jam_mulai,
        jam_selesai: item.jam_selesai,
        kelas: normalizeKelasCode(item.kelas) || 'TI.3E',
        mata_kuliah: item.mata_kuliah,
        ruangan_id: String(item.ruangan_id),
        dosen_id: String(item.dosen_id)
      });
    } else {
      setEditingItem(null);
      setFormData({
        hari: activeHari !== 'Semua' ? activeHari : 'Senin',
        jam_mulai: '07:30',
        jam_selesai: '09:10',
        kelas: kelasFilter || 'TI.3E',
        mata_kuliah: '',
        ruangan_id: ruanganList.length > 0 ? String(ruanganList[0].id) : '',
        dosen_id: dosenList.length > 0 ? String(dosenList[0].id) : ''
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const payload = {
        ...formData,
        ruangan_id: parseInt(formData.ruangan_id, 10),
        dosen_id: parseInt(formData.dosen_id, 10)
      };

      if (editingItem) {
        await api.put(`/jadwal/${editingItem.id}`, payload);
        showNotification(`Jadwal '${formData.mata_kuliah}' berhasil diperbarui.`);
      } else {
        await api.post('/jadwal', payload);
        showNotification(`Jadwal '${formData.mata_kuliah}' berhasil ditambahkan.`);
      }
      setIsModalOpen(false);
      fetchAllData();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Gagal menyimpan jadwal.');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/jadwal/${deleteTarget.id}`);
      showNotification(`Jadwal '${deleteTarget.mata_kuliah}' berhasil dihapus.`);
      setDeleteTarget(null);
      fetchAllData();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Gagal menghapus jadwal.');
    }
  };

  const handleCancelJamGanti = async (item) => {
    const confirmed = window.confirm(
      `Batalkan pengajuan jam ganti '${item.mata_kuliah}' oleh ${item.dosen_nama} pada tanggal ${item.tanggal} (${item.jam_mulai}-${item.jam_selesai})?`
    );
    if (!confirmed) return;

    try {
      setCancelingId(item.id);
      await api.put(`/jam-ganti/${item.id}/cancel`);
      showNotification(`Jam ganti '${item.mata_kuliah}' telah dibatalkan.`);
      fetchAllData();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Gagal membatalkan jam ganti.');
    } finally {
      setCancelingId(null);
    }
  };

  const formatTanggalIndo = (dateStr) => {
    if (!dateStr) return '-';
    try {
      const dt = new Date(`${dateStr}T12:00:00+07:00`);
      return new Intl.DateTimeFormat('id-ID', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }).format(dt);
    } catch {
      return dateStr;
    }
  };

  const availableKelas = Array.from(new Set(jadwalList.map((j) => j.kelas))).sort();
  const activeJamGantiCount = jamGantiList.filter((g) => g.status === 'Aktif').length;

  const filteredJadwal = jadwalList.filter((item) => {
    const matchHari = activeHari === 'Semua' || item.hari === activeHari;
    const matchKelas = !kelasFilter || item.kelas === kelasFilter;
    const q = searchQuery.toLowerCase();
    const matchSearch =
      !q ||
      item.mata_kuliah?.toLowerCase().includes(q) ||
      item.kode_ruangan?.toLowerCase().includes(q) ||
      item.nama_ruangan?.toLowerCase().includes(q) ||
      item.dosen_nama?.toLowerCase().includes(q) ||
      item.kelas?.toLowerCase().includes(q);

    return matchHari && matchKelas && matchSearch;
  });

  const filteredJamGanti = jamGantiList.filter((item) => {
    const matchStatus = !jamGantiStatusFilter || item.status === jamGantiStatusFilter;
    const q = jamGantiSearch.toLowerCase();
    const matchSearch =
      !q ||
      item.mata_kuliah?.toLowerCase().includes(q) ||
      item.kode_ruangan?.toLowerCase().includes(q) ||
      item.dosen_nama?.toLowerCase().includes(q) ||
      item.kelas?.toLowerCase().includes(q) ||
      item.tanggal?.includes(q);

    return matchStatus && matchSearch;
  });

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-3 text-emerald-400 text-sm">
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

      {/* Main Section Switcher: Jadwal Reguler vs Pengajuan Jam Ganti */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-sm">
        <div className="flex items-center gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800">
          <button
            onClick={() => setSectionTab('reguler')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              sectionTab === 'reguler'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            <span>Jadwal Reguler (PBM)</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-200">
              {jadwalList.length}
            </span>
          </button>

          <button
            onClick={() => setSectionTab('jam_ganti')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              sectionTab === 'jam_ganti'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <CalendarClock className="w-4 h-4" />
            <span>Pengajuan Jam Ganti</span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                activeJamGantiCount > 0
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {activeJamGantiCount} Aktif
            </span>
          </button>
        </div>

        {sectionTab === 'reguler' && (
          <button
            onClick={() => handleOpenModal()}
            className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition shadow-lg shadow-indigo-600/25 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Jadwal Kelas</span>
          </button>
        )}
      </div>

      {/* ==========================================
          TAB 1: JADWAL REGULER (PBM)
      ========================================== */}
      {sectionTab === 'reguler' ? (
        <>
          {/* Day Filter Tabs */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900/60 border border-slate-800/80 p-4 rounded-xl text-xs">
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800">
              {['Semua', ...HARI_LIST].map((hari) => {
                const count =
                  hari === 'Semua'
                    ? jadwalList.length
                    : jadwalList.filter((j) => j.hari === hari).length;
                return (
                  <button
                    key={hari}
                    onClick={() => setActiveHari(hari)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      activeHari === hari
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <span>{hari}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                        activeHari === hari
                          ? 'bg-indigo-500/40 text-white'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari Matkul, Ruangan, Dosen..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <select
                value={kelasFilter}
                onChange={(e) => setKelasFilter(e.target.value)}
                className="w-full sm:w-auto bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="">Semua Kelas</option>
                {availableKelas.map((k) => (
                  <option key={k} value={k}>
                    Kelas: {k}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Jadwal Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-950/60 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="py-3.5 px-6">Hari & Jam</th>
                    <th className="py-3.5 px-6">Kelas</th>
                    <th className="py-3.5 px-6">Mata Kuliah</th>
                    <th className="py-3.5 px-6">Ruangan</th>
                    <th className="py-3.5 px-6">Dosen Pengajar</th>
                    <th className="py-3.5 px-6 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-normal">
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="py-12 text-center text-slate-500">
                        <div className="w-6 h-6 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mx-auto mb-2"></div>
                        <span>Memuat jadwal perkuliahan...</span>
                      </td>
                    </tr>
                  ) : filteredJadwal.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-12 text-center text-slate-500">
                        Tidak ada jadwal perkuliahan yang sesuai dengan filter.
                      </td>
                    </tr>
                  ) : (
                    filteredJadwal.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-4 px-6">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border mb-1 ${getHariBadgeClass(
                              item.hari
                            )}`}
                          >
                            {item.hari}
                          </span>
                          <div className="flex items-center gap-1.5 text-xs text-slate-300 font-mono">
                            <Clock className="w-3.5 h-3.5 text-slate-500" />
                            <span>
                              {item.jam_mulai} - {item.jam_selesai}
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold text-white">
                            {item.kelas}
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          <div className="font-medium text-white flex items-center gap-2">
                            <BookOpen className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                            <span>{item.mata_kuliah}</span>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-2">
                            <DoorClosed className="w-4 h-4 text-slate-400 flex-shrink-0" />
                            <div>
                              <div className="font-mono text-xs font-bold text-indigo-400">
                                {item.kode_ruangan}
                              </div>
                              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                                <span>{item.ruangan_kategori}</span>
                                <span>•</span>
                                <span
                                  className={
                                    item.ruangan_status === 'Tersedia'
                                      ? 'text-emerald-400'
                                      : item.ruangan_status === 'Dipinjam'
                                      ? 'text-amber-400'
                                      : 'text-rose-400'
                                  }
                                >
                                  {item.ruangan_status}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-2 text-xs text-slate-200">
                            <GraduationCap className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                            <span>{item.dosen_nama}</span>
                          </div>
                        </td>
                        <td className="py-4 px-6 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => handleOpenModal(item)}
                              className="p-2 rounded-lg text-slate-400 hover:text-indigo-400 hover:bg-indigo-500/10 transition cursor-pointer"
                              title="Edit Jadwal"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(item)}
                              className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                              title="Hapus Jadwal"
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
        </>
      ) : (
        /* ==========================================
           TAB 2: PENGAJUAN JAM GANTI DOSEN
        ========================================== */
        <>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-900/60 border border-slate-800/80 p-4 rounded-xl text-xs">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={jamGantiSearch}
                onChange={(e) => setJamGantiSearch(e.target.value)}
                placeholder="Cari Dosen, Mata Kuliah, Kelas, Tanggal..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <select
                value={jamGantiStatusFilter}
                onChange={(e) => setJamGantiStatusFilter(e.target.value)}
                className="w-full sm:w-auto bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="">Semua Status</option>
                <option value="Aktif">Status: Aktif</option>
                <option value="Selesai">Status: Selesai</option>
                <option value="Dibatalkan">Status: Dibatalkan</option>
              </select>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-950/60 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="py-3.5 px-6">Tanggal & Jam</th>
                    <th className="py-3.5 px-6">Kelas</th>
                    <th className="py-3.5 px-6">Mata Kuliah</th>
                    <th className="py-3.5 px-6">Ruangan</th>
                    <th className="py-3.5 px-6">Dosen Pengajar</th>
                    <th className="py-3.5 px-6">Status</th>
                    <th className="py-3.5 px-6 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-normal">
                  {loading ? (
                    <tr>
                      <td colSpan="7" className="py-12 text-center text-slate-500">
                        <div className="w-6 h-6 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mx-auto mb-2"></div>
                        <span>Memuat pengajuan jam ganti...</span>
                      </td>
                    </tr>
                  ) : filteredJamGanti.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-12 text-center text-slate-500">
                        Belum ada data pengajuan jam ganti dari dosen.
                      </td>
                    </tr>
                  ) : (
                    filteredJamGanti.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-4 px-6">
                          <div className="font-semibold text-white text-xs mb-1">
                            {formatTanggalIndo(item.tanggal)}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono">
                            <Clock className="w-3.5 h-3.5 text-indigo-400" />
                            <span>
                              {item.jam_mulai} - {item.jam_selesai}
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold text-white">
                            {item.kelas}
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          <div className="font-medium text-white flex items-center gap-2">
                            <BookOpen className="w-4 h-4 text-amber-400 flex-shrink-0" />
                            <span>{item.mata_kuliah}</span>
                          </div>
                          {item.keterangan && (
                            <p className="text-[11px] text-slate-400 mt-0.5 pl-6">
                              Catatan: {item.keterangan}
                            </p>
                          )}
                        </td>
                        <td className="py-4 px-6">
                          <div className="font-mono text-xs font-bold text-indigo-400">
                            {item.kode_ruangan}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {item.nama_ruangan} ({item.ruangan_kategori})
                          </div>
                        </td>
                        <td className="py-4 px-6 text-xs text-slate-200">
                          <div className="flex items-center gap-2">
                            <GraduationCap className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                            <span>{item.dosen_nama}</span>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getJamGantiStatusBadge(
                              item.status
                            )}`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right">
                          {item.status === 'Aktif' ? (
                            <button
                              onClick={() => handleCancelJamGanti(item)}
                              disabled={cancelingId === item.id}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-400 bg-rose-500/10 hover:bg-rose-600 hover:text-white border border-rose-500/20 transition cursor-pointer disabled:opacity-50"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>{cancelingId === item.id ? 'Membatalkan...' : 'Batalkan'}</span>
                            </button>
                          ) : (
                            <span className="text-xs text-slate-600 italic">-</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Modal Tambah / Edit Jadwal Reguler */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-5">
              <div className="flex items-center gap-2.5">
                <CalendarDays className="w-5 h-5 text-indigo-400" />
                <h3 className="text-base font-bold text-white">
                  {editingItem ? 'Edit Jadwal Kelas' : 'Tambah Jadwal Kelas Baru'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-300 font-medium mb-1.5">Hari Kuliah *</label>
                  <select
                    value={formData.hari}
                    onChange={(e) => setFormData({ ...formData, hari: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                    required
                  >
                    {HARI_LIST.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1.5">Kelas *</label>
                  <select
                    value={formData.kelas}
                    onChange={(e) => setFormData({ ...formData, kelas: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500 font-mono font-semibold cursor-pointer"
                    required
                  >
                    {ALL_KELAS_GROUPS.map((grp) => (
                      <optgroup key={grp.label} label={grp.label}>
                        {grp.options.map((kls) => (
                          <option key={kls} value={kls}>
                            {kls}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-300 font-medium mb-1.5">Jam Mulai *</label>
                  <input
                    type="time"
                    value={formData.jam_mulai}
                    onChange={(e) => setFormData({ ...formData, jam_mulai: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1.5">Jam Selesai *</label>
                  <input
                    type="time"
                    value={formData.jam_selesai}
                    onChange={(e) => setFormData({ ...formData, jam_selesai: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1.5">Mata Kuliah *</label>
                <input
                  type="text"
                  value={formData.mata_kuliah}
                  onChange={(e) => setFormData({ ...formData, mata_kuliah: e.target.value })}
                  placeholder="Contoh: Workshop Pengembangan Perangkat Lunak"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1.5">Ruangan *</label>
                <select
                  value={formData.ruangan_id}
                  onChange={(e) => setFormData({ ...formData, ruangan_id: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                  required
                >
                  <option value="">-- Pilih Ruangan --</option>
                  {ruanganList.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.kode_ruangan} - {r.nama_ruangan} ({r.kategori})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1.5">Dosen Pengajar *</label>
                <select
                  value={formData.dosen_id}
                  onChange={(e) => setFormData({ ...formData, dosen_id: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                  required
                >
                  <option value="">-- Pilih Dosen Pengajar --</option>
                  {dosenList.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nama} ({d.identifier})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-300 bg-slate-800 hover:bg-slate-700 font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl text-white bg-indigo-600 hover:bg-indigo-500 font-semibold shadow-lg shadow-indigo-600/25 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan Jadwal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Jadwal Reguler */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h3 className="text-base font-bold text-white mb-2">Hapus Jadwal Kelas?</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-5">
              Anda yakin ingin menghapus jadwal <strong className="text-white">{deleteTarget.mata_kuliah}</strong> ({deleteTarget.hari}, {deleteTarget.jam_mulai}-{deleteTarget.jam_selesai})?
            </p>
            <div className="flex justify-end gap-3 text-xs">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl text-slate-300 bg-slate-800 hover:bg-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 rounded-xl text-white bg-rose-600 hover:bg-rose-500 font-semibold cursor-pointer"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default JadwalPage;
