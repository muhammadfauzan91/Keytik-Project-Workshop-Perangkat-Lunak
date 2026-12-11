import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import {
  DoorClosed,
  Projector,
  KeyRound,
  Clock,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Layers,
  ArrowUpRight,
  User,
  GraduationCap
} from 'lucide-react';

const DashboardPage = () => {
  const [stats, setStats] = useState({
    ruanganTersedia: 0,
    ruanganDipinjam: 0,
    ruanganMaintenance: 0,
    totalRuangan: 0,
    infokusTersedia: 0,
    infokusDipinjam: 0,
    infokusRusak: 0,
    totalInfokus: 0,
    activeBorrowingsCount: 0,
    verificationQueueCount: 0
  });

  const [activeBorrowings, setActiveBorrowings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchDashboardData = async () => {
    try {
      setError('');
      // Ambil data ruangan, infokus, peminjaman aktif, dan antrean verifikasi
      const [ruanganRes, infokusRes, borrowRes, queueRes] = await Promise.all([
        api.get('/inventory/ruangan'),
        api.get('/inventory/infokus'),
        api.get('/borrow/all'),
        api.get('/return/queue')
      ]);

      const ruanganList = ruanganRes.data.data || [];
      const infokusList = infokusRes.data.data || [];
      const allBorrowings = borrowRes.data.data || [];
      const queueList = queueRes.data.data || [];

      // Hitung metrik Ruangan
      const rTersedia = ruanganList.filter((r) => r.status === 'Tersedia').length;
      const rDipinjam = ruanganList.filter((r) => r.status === 'Dipinjam').length;
      const rMaint = ruanganList.filter((r) => r.status === 'Maintenance').length;

      // Hitung metrik Infokus
      const iTersedia = infokusList.filter((i) => i.status === 'Tersedia').length;
      const iDipinjam = infokusList.filter((i) => i.status === 'Dipinjam').length;
      const iRusak = infokusList.filter((i) => i.status === 'Rusak').length;

      // Filter peminjaman yang sedang aktif ('Dipinjam' & 'Menunggu Verifikasi')
      const activeList = allBorrowings.filter((b) => b.status === 'Dipinjam' || b.status === 'Menunggu Verifikasi');

      setStats({
        ruanganTersedia: rTersedia,
        ruanganDipinjam: rDipinjam,
        ruanganMaintenance: rMaint,
        totalRuangan: ruanganList.length,
        infokusTersedia: iTersedia,
        infokusDipinjam: iDipinjam,
        infokusRusak: iRusak,
        totalInfokus: infokusList.length,
        activeBorrowingsCount: activeList.filter((b) => b.status === 'Dipinjam').length,
        verificationQueueCount: queueList.length
      });

      setActiveBorrowings(activeList);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError('Gagal memuat ringkasan dashboard. Pastikan backend server berjalan.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchDashboardData();
  };

  const formatDateTime = (isoString) => {
    if (!isoString) return '-';
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  return (
    <div className="space-y-7">
      {/* Top Welcome Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Monitoring Peminjaman Real-time
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Pantau status ketersediaan inventaris dan pengguna yang sedang memegang kunci saat ini
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 hover:text-white rounded-xl border border-slate-700 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-indigo-400' : ''}`} />
            <span>{refreshing ? 'Memperbarui...' : 'Segarkan Data'}</span>
          </button>

          <Link
            to="/qr-generator"
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition shadow-lg shadow-indigo-600/25"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Generate QR Hari Ini</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-3 text-rose-400 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Ruangan Tersedia */}
        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden group hover:border-emerald-500/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Ruangan Tersedia</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20">
              <DoorClosed className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-white tracking-tight">
              {loading ? '...' : stats.ruanganTersedia}
            </span>
            <span className="text-xs text-slate-500">/ {stats.totalRuangan} Ruang</span>
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs">
            <span className="text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded font-medium">
              {stats.ruanganDipinjam} Dipinjam
            </span>
            {stats.ruanganMaintenance > 0 && (
              <span className="text-rose-400 bg-rose-400/10 px-2 py-0.5 rounded font-medium">
                {stats.ruanganMaintenance} Maint.
              </span>
            )}
          </div>
        </div>

        {/* Card 2: Infokus Tersedia */}
        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden group hover:border-blue-500/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Infokus Tersedia</span>
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center border border-blue-500/20">
              <Projector className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-white tracking-tight">
              {loading ? '...' : stats.infokusTersedia}
            </span>
            <span className="text-xs text-slate-500">/ {stats.totalInfokus} Unit</span>
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs">
            <span className="text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded font-medium">
              {stats.infokusDipinjam} Dipinjam
            </span>
            {stats.infokusRusak > 0 && (
              <span className="text-rose-400 bg-rose-400/10 px-2 py-0.5 rounded font-medium">
                {stats.infokusRusak} Rusak
              </span>
            )}
          </div>
        </div>

        {/* Card 3: Peminjaman Aktif */}
        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden group hover:border-indigo-500/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Sedang Dipinjam</span>
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center border border-indigo-500/20">
              <KeyRound className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-white tracking-tight">
              {loading ? '...' : stats.activeBorrowingsCount}
            </span>
            <span className="text-xs text-indigo-400">Kunci keluar</span>
          </div>
          <p className="mt-3 text-xs text-slate-500">Belum melakukan scan pengembalian</p>
        </div>

        {/* Card 4: Antrean Verifikasi */}
        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 relative overflow-hidden group hover:border-amber-500/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Menunggu Verifikasi</span>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center border border-amber-500/20">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-white tracking-tight">
              {loading ? '...' : stats.verificationQueueCount}
            </span>
            <span className="text-xs text-amber-400">Perlu dicek</span>
          </div>
          <div className="mt-3">
            <Link
              to="/verification"
              className="text-xs text-indigo-400 hover:text-indigo-300 font-medium inline-flex items-center gap-1"
            >
              <span>Buka antrean meja admin</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Real-time Active Borrowings Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-400" />
              <span>Daftar Peminjaman Aktif (Real-Time)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Menampilkan ruangan & infokus yang statusnya belum selesai diverifikasi
            </p>
          </div>
          <span className="text-xs px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-400 font-medium border border-indigo-500/20">
            {activeBorrowings.length} Transaksi Aktif
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950/60 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-6">ID</th>
                <th className="py-3.5 px-6">Peminjam</th>
                <th className="py-3.5 px-6">Ruangan</th>
                <th className="py-3.5 px-6">Infokus</th>
                <th className="py-3.5 px-6">Waktu Pinjam</th>
                <th className="py-3.5 px-6">Status</th>
                <th className="py-3.5 px-6">Keperluan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-normal">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mx-auto mb-2"></div>
                    <span>Memuat data transaksi aktif...</span>
                  </td>
                </tr>
              ) : activeBorrowings.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-500">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500/40 mx-auto mb-2" />
                    <p className="font-medium text-slate-400">Tidak ada peminjaman aktif saat ini.</p>
                    <p className="text-xs mt-1">Semua kunci ruangan dan infokus tersedia di meja Lobi TIK.</p>
                  </td>
                </tr>
              ) : (
                activeBorrowings.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-4 px-6 font-mono text-xs text-slate-400">
                      #{item.id}
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center font-bold text-xs border border-indigo-500/20">
                          {item.role === 'dosen' ? <GraduationCap className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                        </div>
                        <div>
                          <div className="font-medium text-white">{item.user_nama}</div>
                          <div className="text-xs text-slate-400">
                            {item.identifier} •{' '}
                            <span className="capitalize">{item.role}</span>
                            {item.semester && ` (Smt ${item.semester})`}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="font-medium text-slate-200">{item.nama_ruangan}</div>
                      <div className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                        <span className="font-mono">{item.kode_ruangan}</span>
                        <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                          item.kategori === 'Lab'
                            ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                            : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                        }`}>
                          {item.kategori}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      {item.kode_infokus ? (
                        <div>
                          <div className="font-medium text-slate-200">{item.merk_model}</div>
                          <div className="text-xs text-slate-400 font-mono">{item.kode_infokus}</div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-600">- Tanpa Infokus -</span>
                      )}
                    </td>
                    <td className="py-4 px-6 text-xs text-slate-300">
                      {formatDateTime(item.waktu_pinjam)}
                    </td>
                    <td className="py-4 px-6">
                      {item.status === 'Menunggu Verifikasi' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping"></span>
                          Menunggu Verifikasi
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-full border border-indigo-500/20">
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                          Sedang Dipinjam
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-6 text-xs text-slate-400 max-w-xs truncate">
                      {item.keperluan || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
