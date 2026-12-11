import React from 'react';
import { FileText, Printer, X } from 'lucide-react';
import { formatDateTimeWIB, formatDurationClean } from '../utils/formatters';

/**
 * Modal Slip Bukti Pengembalian Selesai (Digunakan di VerificationPage & HistoryPage)
 * Area #printable-slip dioptimalkan khusus agar saat window.print() hanya kartu slip yang tercetak.
 */
const ReceiptSlipModal = ({ slip, onClose }) => {
  if (!slip) return null;

  const durationText = formatDurationClean(slip.totalDurasiMenit);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 print:static print:inset-auto print:bg-white print:backdrop-blur-none print:p-0 print:block">
      <div
        id="printable-slip"
        className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-7 shadow-2xl relative print:bg-white print:border-slate-300 print:shadow-none print:text-slate-900 print:mx-auto"
      >
        {/* Header Slip */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 print:border-slate-300 mb-6">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 print:bg-emerald-50 print:text-emerald-700 flex items-center justify-center border border-emerald-500/20 print:border-emerald-300">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white print:text-slate-900 text-base">
                Bukti Pengembalian Selesai
              </h3>
              <p className="text-xs text-slate-400 print:text-slate-600">
                KEYTIK Gedung Teknologi Informasi • Politeknik Negeri Lhokseumawe
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 print:hidden cursor-pointer"
            title="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Receipt Content */}
        <div className="bg-slate-950 print:bg-slate-50 border border-slate-800/80 print:border-slate-300 rounded-xl p-5 space-y-3.5 text-xs font-mono">
          <div className="flex items-center justify-between border-b border-slate-800 print:border-slate-200 pb-2.5">
            <span className="text-slate-400 print:text-slate-600">ID Transaksi:</span>
            <span className="font-bold text-indigo-400 print:text-indigo-700">#{slip.id}</span>
          </div>

          <div className="flex items-center justify-between border-b border-slate-800 print:border-slate-200 pb-2.5">
            <span className="text-slate-400 print:text-slate-600">Status Akhir:</span>
            <span className="font-bold text-emerald-400 print:text-emerald-700 bg-emerald-500/10 print:bg-emerald-100 px-2.5 py-0.5 rounded border border-emerald-500/20 print:border-emerald-300">
              SELESAI (Dikembalikan)
            </span>
          </div>

          <div className="flex items-start justify-between gap-4 border-b border-slate-800 print:border-slate-200 pb-2.5">
            <span className="text-slate-400 print:text-slate-600 shrink-0">Peminjam:</span>
            <span className="font-bold text-white print:text-slate-900 text-right">
              {slip.peminjamNama} ({slip.identifier})
              {slip.kelas ? ` • ${slip.kelas}` : slip.role ? ` • ${slip.role}` : ''}
            </span>
          </div>

          <div className="flex items-start justify-between gap-4 border-b border-slate-800 print:border-slate-200 pb-2.5">
            <span className="text-slate-400 print:text-slate-600 shrink-0">Ruangan:</span>
            <span className="text-slate-200 print:text-slate-900 text-right">
              {slip.kodeRuangan} - {slip.namaRuangan}
              {slip.kategori ? ` (${slip.kategori})` : ''}
            </span>
          </div>

          {slip.kodeInfokus && (
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 print:border-slate-200 pb-2.5">
              <span className="text-slate-400 print:text-slate-600 shrink-0">Infokus:</span>
              <span className="text-slate-200 print:text-slate-900 text-right">
                {slip.kodeInfokus} ({slip.merkModel})
              </span>
            </div>
          )}

          <div className="flex items-center justify-between border-b border-slate-800 print:border-slate-200 pb-2.5">
            <span className="text-slate-400 print:text-slate-600">Waktu Pinjam:</span>
            <span className="text-slate-200 print:text-slate-900 font-semibold">
              {formatDateTimeWIB(slip.waktuPinjam)}
            </span>
          </div>

          <div className="flex items-center justify-between border-b border-slate-800 print:border-slate-200 pb-2.5">
            <span className="text-slate-400 print:text-slate-600">Waktu Kembali:</span>
            <span className="text-slate-200 print:text-slate-900 font-semibold">
              {formatDateTimeWIB(slip.waktuKembali)}
            </span>
          </div>

          <div className="flex items-center justify-between border-b border-slate-800 print:border-slate-200 pb-2.5">
            <span className="text-slate-400 print:text-slate-600">Total Durasi Pemakaian:</span>
            <span className="font-bold text-amber-400 print:text-amber-700 text-sm">
              {durationText}
            </span>
          </div>

          {slip.keperluan && (
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 print:border-slate-200 pb-2.5">
              <span className="text-slate-400 print:text-slate-600 shrink-0">Keperluan:</span>
              <span className="text-slate-300 print:text-slate-800 text-right">
                {slip.keperluan}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-slate-400 print:text-slate-600">Diverifikasi Oleh:</span>
            <span className="text-indigo-400 print:text-indigo-700 font-semibold">
              {slip.verifikatorNama || 'Administrator'} (Admin)
            </span>
          </div>
        </div>

        {/* Footer Info Khusus Print */}
        <p className="hidden print:block text-[10px] text-center text-slate-500 mt-4">
          Dokumen bukti pengembalian resmi dicetak dari Sistem KEYTIK Gedung TIK PNL.
        </p>

        {/* Action Buttons (Disembunyikan saat Print/PDF) */}
        <div className="mt-6 flex items-center justify-between gap-3 print:hidden">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-indigo-400" />
            <span>Cetak Slip</span>
          </button>

          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 transition shadow-md shadow-indigo-600/30 cursor-pointer"
          >
            Tutup Jendela
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReceiptSlipModal;
