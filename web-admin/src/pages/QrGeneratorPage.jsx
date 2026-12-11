import React, { useState, useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import api from '../services/api';
import {
  QrCode,
  RefreshCw,
  Printer,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Download,
  Info,
  KeyRound,
  ShieldCheck,
  Check
} from 'lucide-react';

const QrGeneratorPage = () => {
  const [activeQr, setActiveQr] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchActiveQr = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await api.get('/qr/active');
      if (response.data.success) {
        setActiveQr(response.data.data);
      }
    } catch (err) {
      if (err.response?.status === 404) {
        setActiveQr(null);
      } else {
        setError(err.response?.data?.message || 'Gagal mengambil QR aktif.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActiveQr();
  }, []);

  const handleGenerateDaily = async () => {
    const confirmGen = window.confirm(
      'Apakah Anda yakin ingin membuat Token QR Harian Baru? Tindakan ini akan menonaktifkan QR token sebelumnya dan pengguna harus scan QR terbaru hari ini.'
    );
    if (!confirmGen) return;

    try {
      setGenerating(true);
      setError('');
      const response = await api.post('/qr/generate-daily');
      if (response.data.success) {
        setActiveQr(response.data.data);
        setSuccessMsg('QR Token harian baru berhasil digenerate dan diaktifkan!');
        setTimeout(() => setSuccessMsg(''), 5000);
      }
    } catch (err) {
      console.error('Error generating daily QR:', err);
      setError(err.response?.data?.message || 'Gagal men-generate token QR baru.');
    } finally {
      setGenerating(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const todayFormatted = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }).format(activeQr?.tanggal ? new Date(activeQr.tanggal) : new Date());

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-3 text-emerald-400 text-sm no-print">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-3 text-rose-400 text-sm no-print">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Header Info & Actions (Hidden during print) */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 no-print shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <QrCode className="w-6 h-6 text-indigo-400" />
            <span>Penerbitan QR Code Harian (Lobi Gedung TIK)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            Sistem mewajibkan peminjam melakukan scan fisik di area Lobi TIK. Cetak lembar QR Code ini
            dan tempelkan pada meja admin setiap pagi untuk keamanan.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handlePrint}
            disabled={!activeQr}
            className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-xl border border-slate-700 transition cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-4 h-4 text-indigo-400" />
            <span>Cetak Lembar QR (A4)</span>
          </button>

          <button
            onClick={handleGenerateDaily}
            disabled={generating}
            className="flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition shadow-lg shadow-indigo-600/30 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
            <span>{generating ? 'Membuat Token...' : 'Generate QR Harian Baru'}</span>
          </button>
        </div>
      </div>

      {/* Status Info Banner (Hidden during print) */}
      {activeQr && (
        <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-4 flex items-center justify-between text-xs text-slate-300 no-print">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-indigo-400" />
            <span>
              Token QR Aktif untuk Tanggal:{' '}
              <strong className="text-white font-semibold">{todayFormatted}</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>Status: Beroperasi Aktif</span>
          </div>
        </div>
      )}

      {/* Printable Paper Area (2 QR Codes Besar: Pinjam & Kembali) */}
      {loading ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-16 text-center text-slate-500">
          <div className="w-8 h-8 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mx-auto mb-3"></div>
          <span>Memuat Token QR Harian...</span>
        </div>
      ) : !activeQr ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-16 text-center text-slate-400">
          <QrCode className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-white mb-1">Belum Ada QR Token Aktif Hari Ini</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mb-5">
            Klik tombol "Generate QR Harian Baru" di atas untuk membuat pasangan QR Peminjaman & Pengembalian.
          </p>
          <button
            onClick={handleGenerateDaily}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition shadow-lg shadow-indigo-600/30"
          >
            Generate QR Sekarang
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* ==========================================
              KARTU 1: QR CODE PEMINJAMAN
          ========================================== */}
          <div className="printable-card bg-slate-900 border-2 border-indigo-500/30 rounded-3xl p-8 flex flex-col items-center text-center shadow-xl relative overflow-hidden">
            {/* Header Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-400 text-xs font-semibold border border-indigo-500/20 mb-4">
              <KeyRound className="w-3.5 h-3.5" />
              <span>KEYTIK • LOBI TIK</span>
            </div>

            <h3 className="text-2xl font-black text-white tracking-tight uppercase">
              QR Peminjaman
            </h3>
            <p className="text-xs text-slate-400 mt-1 mb-6 max-w-xs">
              Scan QR ini untuk mengajukan peminjaman Kunci Ruangan (Teori/Lab) & Infokus
            </p>

            {/* QR Code Canvas Frame */}
            <div className="p-4 bg-white rounded-2xl shadow-2xl border-4 border-indigo-500/20 flex items-center justify-center">
              <QRCodeSVG
                value={activeQr.token_pinjam}
                size={220}
                level="H"
                includeMargin={true}
              />
            </div>

            {/* Token Text */}
            <div className="mt-6 w-full max-w-xs">
              <div className="text-[11px] text-slate-500 uppercase tracking-wider mb-1 font-semibold">
                Kode Token Pinjam
              </div>
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2 font-mono text-xs font-bold text-indigo-400 tracking-wider break-all select-all">
                {activeQr.token_pinjam}
              </div>
            </div>

            {/* Footer Notice */}
            <div className="mt-6 text-[11px] text-slate-500 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
              <span>Wajib berada dalam radius 50m dari Lobi TIK</span>
            </div>
          </div>

          {/* ==========================================
              KARTU 2: QR CODE PENGEMBALIAN
          ========================================== */}
          <div className="printable-card bg-slate-900 border-2 border-emerald-500/30 rounded-3xl p-8 flex flex-col items-center text-center shadow-xl relative overflow-hidden">
            {/* Header Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-semibold border border-emerald-500/20 mb-4">
              <Check className="w-3.5 h-3.5" />
              <span>KEYTIK • LOBI TIK</span>
            </div>

            <h3 className="text-2xl font-black text-white tracking-tight uppercase">
              QR Pengembalian
            </h3>
            <p className="text-xs text-slate-400 mt-1 mb-6 max-w-xs">
              Scan QR ini sebelum menyerahkan kunci & infokus fisik ke meja admin
            </p>

            {/* QR Code Canvas Frame */}
            <div className="p-4 bg-white rounded-2xl shadow-2xl border-4 border-emerald-500/20 flex items-center justify-center">
              <QRCodeSVG
                value={activeQr.token_kembali}
                size={220}
                level="H"
                includeMargin={true}
              />
            </div>

            {/* Token Text */}
            <div className="mt-6 w-full max-w-xs">
              <div className="text-[11px] text-slate-500 uppercase tracking-wider mb-1 font-semibold">
                Kode Token Kembali
              </div>
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2 font-mono text-xs font-bold text-emerald-400 tracking-wider break-all select-all">
                {activeQr.token_kembali}
              </div>
            </div>

            {/* Footer Notice */}
            <div className="mt-6 text-[11px] text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
              <span>Serahkan kunci ke admin setelah scan berhasil</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default QrGeneratorPage;
