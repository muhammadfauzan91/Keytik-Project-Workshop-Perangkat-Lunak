import React, { useState, useEffect } from 'react';
import api from '../services/api';
import ReceiptSlipModal from '../components/ReceiptSlipModal';
import { formatDateTimeWIB } from '../utils/formatters';
import {
  ClipboardCheck,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Clock,
  User,
  GraduationCap
} from 'lucide-react';

const VerificationPage = () => {
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [processingId, setProcessingId] = useState(null);

  // Modal Bukti / Invoice Pengembalian
  const [receiptData, setReceiptData] = useState(null);

  const fetchQueue = async () => {
    try {
      setError('');
      const response = await api.get('/return/queue');
      setQueue(response.data.data || []);
    } catch (err) {
      console.error('Error fetching verification queue:', err);
      setError('Gagal memuat antrean verifikasi pengembalian.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchQueue();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchQueue();
  };

  const handleVerify = async (item) => {
    const confirmAction = window.confirm(
      `Verifikasi pengembalian untuk ${item.peminjam_nama}?\n\nPastikan Kunci Ruangan '${item.kode_ruangan}'${
        item.kode_infokus ? ` dan Infokus '${item.kode_infokus}'` : ''
      } telah diterima secara fisik di meja admin dalam kondisi baik.`
    );
    if (!confirmAction) return;

    try {
      setProcessingId(item.id);
      setError('');
      const response = await api.post(`/return/verify/${item.id}`);

      if (response.data.success) {
        const v = response.data.data;
        setReceiptData({
          id: v.transaksi_id,
          peminjamNama: item.peminjam_nama,
          identifier: item.peminjam_nim_nip,
          role: item.peminjam_role,
          kelas: item.peminjam_kelas,
          kodeRuangan: item.kode_ruangan,
          namaRuangan: item.nama_ruangan,
          kategori: item.kategori,
          kodeInfokus: item.kode_infokus,
          merkModel: item.merk_model,
          waktuPinjam: v.waktu_pinjam || item.waktu_pinjam,
          waktuKembali: v.waktu_kembali || item.waktu_kembali || new Date().toISOString(),
          totalDurasiMenit: v.total_durasi_menit,
          keperluan: item.keperluan,
          verifikatorNama: v.verified_by?.nama || 'Administrator'
        });

        setSuccessMsg(`Pengembalian transaksi #${item.id} berhasil disetujui! Status inventaris kini 'Tersedia'.`);
        setTimeout(() => setSuccessMsg(''), 5000);
        fetchQueue();
      }
    } catch (err) {
      console.error('Error verifying return:', err);
      setError(err.response?.data?.message || 'Gagal memverifikasi pengembalian.');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <>
      <div className={receiptData ? 'space-y-6 print:hidden' : 'space-y-6'}>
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

      {/* Header Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-indigo-400" />
            <span>Antrean Verifikasi Pengembalian Fisik</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Peminjam telah melakukan scan QR Pengembalian di Lobi TIK. Periksa fisik kunci/infokus lalu klik "Setujui".
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="px-3.5 py-1.5 rounded-xl bg-amber-500/10 text-amber-400 text-xs font-semibold border border-amber-500/20 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>{queue.length} Menunggu Di Meja</span>
          </span>

          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 hover:text-white rounded-xl border border-slate-700 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-indigo-400' : ''}`} />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {/* Queue Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-950/60 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3.5 px-6">ID</th>
                <th className="py-3.5 px-6">Peminjam</th>
                <th className="py-3.5 px-6">Ruangan</th>
                <th className="py-3.5 px-6">Infokus</th>
                <th className="py-3.5 px-6">Waktu Peminjaman</th>
                <th className="py-3.5 px-6">Estimasi Durasi</th>
                <th className="py-3.5 px-6 text-right">Aksi Verifikasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-normal">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-500">
                    <div className="w-6 h-6 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mx-auto mb-2"></div>
                    <span>Memuat antrean verifikasi...</span>
                  </td>
                </tr>
              ) : queue.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-14 text-center text-slate-500">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500/30 mx-auto mb-2" />
                    <p className="font-semibold text-slate-300 text-base">Tidak ada antrean verifikasi.</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Semua pengembalian kunci & infokus telah diverifikasi oleh admin.
                    </p>
                  </td>
                </tr>
              ) : (
                queue.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-4 px-6 font-mono text-xs text-slate-400 font-semibold">
                      #{item.id}
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center font-bold text-xs border border-indigo-500/20">
                          {item.peminjam_role === 'dosen' ? (
                            <GraduationCap className="w-4 h-4" />
                          ) : (
                            <User className="w-4 h-4" />
                          )}
                        </div>
                        <div>
                          <div className="font-medium text-white">{item.peminjam_nama}</div>
                          <div className="text-xs text-slate-400">
                            {item.peminjam_nim_nip} •{' '}
                            <span className="capitalize text-indigo-400">{item.peminjam_role}</span>
                            {item.semester && ` (Smt ${item.semester})`}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="font-medium text-slate-200">{item.nama_ruangan}</div>
                      <div className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                        <span className="font-mono text-indigo-400">{item.kode_ruangan}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded font-semibold bg-slate-800 text-slate-400">
                          {item.kategori}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      {item.kode_infokus ? (
                        <div>
                          <div className="font-medium text-slate-200">{item.merk_model}</div>
                          <div className="text-xs text-blue-400 font-mono">{item.kode_infokus}</div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-600">- Tanpa Infokus -</span>
                      )}
                    </td>
                    <td className="py-4 px-6 text-xs text-slate-300">
                      <div>Pinjam: {formatDateTimeWIB(item.waktu_pinjam)}</div>
                      <div className="text-slate-400 text-[11px] mt-0.5">
                        Scan Kembali: {formatDateTimeWIB(item.waktu_kembali)}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-xs px-2.5 py-1 rounded-full font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        {item.estimasi_durasi || `${item.estimasi_durasi_menit} menit`}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button
                        onClick={() => handleVerify(item)}
                        disabled={processingId === item.id}
                        className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition shadow-md shadow-emerald-600/25 cursor-pointer disabled:opacity-50"
                      >
                        {processingId === item.id ? (
                          <>
                            <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                            <span>Memproses...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Setujui Pengembalian</span>
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      </div>

      {/* Modal Slip Bukti Pengembalian Terisolasi */}
      <ReceiptSlipModal slip={receiptData} onClose={() => setReceiptData(null)} />
    </>
  );
};

export default VerificationPage;
