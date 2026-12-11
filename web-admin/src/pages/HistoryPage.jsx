import React, { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import ReceiptSlipModal from '../components/ReceiptSlipModal';
import { ALL_KELAS_GROUPS, normalizeKelasCode } from '../constants/kelasOptions';
import {
  formatDateTimeWIB,
  formatDurationClean,
  getWibDateKey,
  getTodayWibKey
} from '../utils/formatters';
import {
  History,
  Search,
  RefreshCw,
  AlertCircle,
  Download,
  Printer,
  Calendar,
  RotateCcw,
  User,
  GraduationCap,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

const ITEMS_PER_PAGE = 10;

const getStatusBadgeStyle = (status) => {
  switch (status) {
    case 'Selesai':
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
    case 'Dipinjam':
      return 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30';
    case 'Menunggu Verifikasi':
      return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
    case 'Dibatalkan':
      return 'bg-rose-500/10 text-rose-400 border-rose-500/30';
    default:
      return 'bg-slate-800 text-slate-400 border-slate-700';
  }
};

const escapeCsvField = (value) => {
  const str = value === null || value === undefined ? '' : String(value);
  return `"${str.replace(/"/g, '""')}"`;
};

const HistoryPage = () => {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // Filter States
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [kelasFilter, setKelasFilter] = useState(''); // '', 'DOSEN', or 'TI.3E', etc.
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Pagination & Receipt Modal
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedSlip, setSelectedSlip] = useState(null);

  const fetchTransactions = async () => {
    try {
      setError('');
      const res = await api.get('/borrow/all');
      const rows = res.data.data || [];
      // Urutkan dari yang terbaru (waktu_pinjam DESC, id DESC)
      rows.sort((a, b) => {
        const ta = new Date(a.waktu_pinjam).getTime();
        const tb = new Date(b.waktu_pinjam).getTime();
        if (tb !== ta) return tb - ta;
        return b.id - a.id;
      });
      setTransactions(rows);
    } catch (err) {
      console.error('Error fetching transaction history:', err);
      setError(err.response?.data?.message || 'Gagal memuat riwayat transaksi peminjaman.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  // Reset ke halaman 1 setiap filter berubah
  useEffect(() => {
    setCurrentPage(1);
  }, [startDate, endDate, kelasFilter, statusFilter, searchQuery]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchTransactions();
  };

  const handleFilterToday = () => {
    const today = getTodayWibKey();
    setStartDate(today);
    setEndDate(today);
  };

  const handleResetFilters = () => {
    setStartDate('');
    setEndDate('');
    setKelasFilter('');
    setStatusFilter('');
    setSearchQuery('');
    setCurrentPage(1);
  };

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return transactions.filter((item) => {
      // 1. Filter Tanggal WIB berdasarkan waktu_pinjam
      if (startDate || endDate) {
        const wibDate = getWibDateKey(item.waktu_pinjam);
        if (!wibDate) return false;
        if (startDate && wibDate < startDate) return false;
        if (endDate && wibDate > endDate) return false;
      }

      // 2. Filter Kelas / Role Dosen
      if (kelasFilter === 'DOSEN') {
        if (item.role !== 'dosen') return false;
      } else if (kelasFilter) {
        if (item.role !== 'mahasiswa') return false;
        if (normalizeKelasCode(item.kelas) !== normalizeKelasCode(kelasFilter)) {
          return false;
        }
      }

      // 3. Filter Status
      if (statusFilter && item.status !== statusFilter) {
        return false;
      }

      // 4. Filter Pencarian Teks
      if (q) {
        const matchName = item.user_nama?.toLowerCase().includes(q);
        const matchId = item.identifier?.toLowerCase().includes(q);
        const matchRoom =
          item.kode_ruangan?.toLowerCase().includes(q) ||
          item.nama_ruangan?.toLowerCase().includes(q);
        const matchInfokus =
          item.kode_infokus?.toLowerCase().includes(q) ||
          item.merk_model?.toLowerCase().includes(q);
        const matchKeperluan = item.keperluan?.toLowerCase().includes(q);
        if (!matchName && !matchId && !matchRoom && !matchInfokus && !matchKeperluan) {
          return false;
        }
      }

      return true;
    });
  }, [transactions, startDate, endDate, kelasFilter, statusFilter, searchQuery]);

  // Pagination slice
  const totalItems = filteredTransactions.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedItems = filteredTransactions.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const handleOpenSlip = (item) => {
    setSelectedSlip({
      id: item.id,
      peminjamNama: item.user_nama,
      identifier: item.identifier,
      role: item.role,
      kelas: item.kelas,
      kodeRuangan: item.kode_ruangan,
      namaRuangan: item.nama_ruangan,
      kategori: item.kategori,
      kodeInfokus: item.kode_infokus,
      merkModel: item.merk_model,
      waktuPinjam: item.waktu_pinjam,
      waktuKembali: item.waktu_kembali,
      totalDurasiMenit: item.total_durasi,
      keperluan: item.keperluan,
      verifikatorNama: item.verifikator_nama || 'Administrator'
    });
  };

  const handleExportCsv = () => {
    if (filteredTransactions.length === 0) {
      alert('Tidak ada data transaksi untuk diekspor sesuai filter saat ini.');
      return;
    }

    const headers = [
      'ID Transaksi',
      'Waktu Pinjam (WIB)',
      'Waktu Kembali (WIB)',
      'Status',
      'NIM / NIP',
      'Nama Peminjam',
      'Role',
      'Kelas',
      'Kode Ruangan',
      'Nama Ruangan',
      'Kategori',
      'Kode Infokus',
      'Merk Infokus',
      'Total Durasi',
      'Keperluan',
      'Verifikator Admin'
    ];

    const rows = filteredTransactions.map((item) => [
      `#TRX-${item.id}`,
      formatDateTimeWIB(item.waktu_pinjam),
      item.waktu_kembali ? formatDateTimeWIB(item.waktu_kembali) : '-',
      item.status,
      item.identifier || '-',
      item.user_nama || '-',
      item.role || '-',
      item.kelas || (item.role === 'dosen' ? 'Dosen' : '-'),
      item.kode_ruangan || '-',
      item.nama_ruangan || '-',
      item.kategori || '-',
      item.kode_infokus || '-',
      item.merk_model || '-',
      formatDurationClean(item.total_durasi),
      item.keperluan || '-',
      item.verifikator_nama || '-'
    ]);

    const csvContent =
      '\uFEFF' +
      [headers, ...rows].map((row) => row.map(escapeCsvField).join(',')).join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const dateStamp = getTodayWibKey() || 'export';
    link.setAttribute('download', `riwayat-transaksi-keytik-${dateStamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className={selectedSlip ? 'space-y-6 print:hidden' : 'space-y-6'}>
        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-3 text-rose-400 text-sm">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-sm">
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
              <History className="w-6 h-6 text-indigo-400" />
              <span>Riwayat Transaksi Peminjaman</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Pantau rekap peminjaman ruangan & infokus, cetak ulang slip bukti, atau ekspor laporan ke Excel/CSV.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 hover:text-white rounded-xl border border-slate-700 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-indigo-400' : ''}`} />
              <span>Segarkan</span>
            </button>

            <button
              onClick={handleExportCsv}
              disabled={filteredTransactions.length === 0}
              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition shadow-lg shadow-emerald-600/25 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV / Excel ({filteredTransactions.length})</span>
            </button>
          </div>
        </div>

        {/* Baris Filter */}
        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Dari Tanggal */}
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Dari Tanggal
              </label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Sampai Tanggal */}
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Sampai Tanggal
              </label>
              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Filter Kelas / Dosen */}
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Kelas / Role Peminjam
              </label>
              <select
                value={kelasFilter}
                onChange={(e) => setKelasFilter(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="">Semua (Dosen & Mahasiswa)</option>
                <option value="DOSEN">Khusus Dosen</option>
                {ALL_KELAS_GROUPS.map((grp) => (
                  <optgroup key={grp.label} label={grp.label}>
                    {grp.options.map((kls) => (
                      <option key={kls} value={kls}>
                        Kelas {kls}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            {/* Filter Status */}
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Status Transaksi
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="">Semua Status</option>
                <option value="Selesai">Selesai</option>
                <option value="Dipinjam">Dipinjam</option>
                <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                <option value="Dibatalkan">Dibatalkan</option>
              </select>
            </div>
          </div>

          {/* Search & Quick Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
            <div className="relative w-full sm:flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari Nama Peminjam, NIM/NIP, Kode Ruangan, atau Kode Infokus..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={handleFilterToday}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 transition cursor-pointer"
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={handleResetFilters}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>

        {/* Tabel Riwayat Transaksi */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-950/60 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3.5 px-5">ID</th>
                  <th className="py-3.5 px-5">Peminjam</th>
                  <th className="py-3.5 px-5">Ruangan & Infokus</th>
                  <th className="py-3.5 px-5">Waktu Pinjam & Kembali</th>
                  <th className="py-3.5 px-5">Durasi</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-normal">
                {loading ? (
                  <tr>
                    <td colSpan="7" className="py-12 text-center text-slate-500">
                      <div className="w-6 h-6 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mx-auto mb-2"></div>
                      <span>Memuat riwayat transaksi...</span>
                    </td>
                  </tr>
                ) : paginatedItems.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-12 text-center text-slate-500">
                      Tidak ada transaksi yang cocok dengan kriteria filter.
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-4 px-5 font-mono text-xs text-slate-400 font-semibold">
                        #{item.id}
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center border border-indigo-500/20 shrink-0">
                            {item.role === 'dosen' ? (
                              <GraduationCap className="w-4 h-4" />
                            ) : (
                              <User className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <div className="font-medium text-white text-xs sm:text-sm">
                              {item.user_nama}
                            </div>
                            <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-1.5">
                              <span className="font-mono">{item.identifier}</span>
                              <span>•</span>
                              <span className="capitalize text-indigo-400">{item.role}</span>
                              {item.kelas && (
                                <span className="px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono text-[10px]">
                                  {item.kelas}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-5">
                        <div className="font-medium text-slate-200 text-xs sm:text-sm">
                          <span className="font-mono text-indigo-400 font-bold">
                            {item.kode_ruangan}
                          </span>{' '}
                          - {item.nama_ruangan}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                          <span className="px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 text-[10px]">
                            {item.kategori}
                          </span>
                          {item.kode_infokus && (
                            <span className="text-blue-400 font-mono">
                              + {item.kode_infokus} ({item.merk_model})
                            </span>
                          )}
                        </div>
                        {item.keperluan && (
                          <div className="text-[11px] text-slate-500 mt-0.5 max-w-xs truncate">
                            {item.keperluan}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-5 text-xs text-slate-300 whitespace-nowrap">
                        <div>Pinjam: {formatDateTimeWIB(item.waktu_pinjam)}</div>
                        <div className="text-slate-400 text-[11px] mt-0.5">
                          Kembali: {item.waktu_kembali ? formatDateTimeWIB(item.waktu_kembali) : '-'}
                        </div>
                      </td>
                      <td className="py-4 px-5 text-xs font-semibold text-amber-400 whitespace-nowrap">
                        {formatDurationClean(item.total_durasi)}
                      </td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${getStatusBadgeStyle(
                            item.status
                          )}`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        {item.status === 'Selesai' ? (
                          <button
                            onClick={() => handleOpenSlip(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-300 bg-indigo-500/10 hover:bg-indigo-600 hover:text-white rounded-xl border border-indigo-500/30 transition cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Lihat / Cetak Slip</span>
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

          {/* Pagination Footer */}
          {totalItems > 0 && (
            <div className="px-6 py-4 bg-slate-950/50 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
              <div>
                Menampilkan{' '}
                <strong className="text-white">
                  {startIndex + 1}–{Math.min(startIndex + ITEMS_PER_PAGE, totalItems)}
                </strong>{' '}
                dari <strong className="text-white">{totalItems}</strong> transaksi
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  title="Halaman Sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                      safePage === pageNum
                        ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                        : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage === totalPages}
                  className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  title="Halaman Berikutnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal Slip Bukti Pengembalian Terisolasi */}
      <ReceiptSlipModal slip={selectedSlip} onClose={() => setSelectedSlip(null)} />
    </>
  );
};

export default HistoryPage;
