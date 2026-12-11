import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import { QRCodeSVG } from 'qrcode.react';
import api from '../services/api';
import {
  Calendar,
  Wifi,
  Smartphone,
  Copy,
  Check,
  X,
  ExternalLink,
  Info
} from 'lucide-react';

const pageTitles = {
  '/': { title: 'Dashboard Utama', subtitle: 'Monitoring status ketersediaan ruangan, infokus, dan peminjaman aktif' },
  '/inventory': { title: 'Manajemen Inventaris', subtitle: 'Kelola data Ruangan Teori, Ruangan Lab, dan unit Infokus Gedung TIK' },
  '/qr-generator': { title: 'QR Code Generator Harian', subtitle: 'Penerbitan token QR fisik harian untuk dipasang di meja Lobi TIK' },
  '/verification': { title: 'Antrean Verifikasi Pengembalian', subtitle: 'Pemeriksaan fisik kunci/infokus dan penyelesaian status transaksi' },
  '/history': { title: 'Riwayat Transaksi Peminjaman', subtitle: 'Log seluruh peminjaman & pengembalian kunci ruangan serta infokus' },
  '/users': { title: 'Kelola Pengguna & Jadwal Piket', subtitle: 'Manajemen data akun Mahasiswa, Dosen, dan penugasan hari piket' },
  '/jadwal': { title: 'Jadwal Perkuliahan (PBM)', subtitle: 'Pengaturan jadwal kelas, ruangan Teori/Lab, dan dosen pengajar per hari' },
  '/settings': { title: 'Pengaturan Akun & Geofencing', subtitle: 'Konfigurasi radius lobi, koordinat, dan keamanan akun admin' }
};

const AdminLayout = () => {
  const location = useLocation();
  const currentMeta = pageTitles[location.pathname] || {
    title: 'Dashboard Admin',
    subtitle: 'Sistem Informasi Peminjaman Kunci & Infokus Gedung TIK'
  };

  const todayFormatted = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }).format(new Date());

  // State Informasi IP Jaringan Laptop Dinamis
  const [networkInfo, setNetworkInfo] = useState(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const fetchNetworkInfo = async () => {
      try {
        const res = await api.get('/network-ip');
        if (res.data.success) {
          setNetworkInfo(res.data);
        }
      } catch (err) {
        console.warn('Gagal mengambil info IP server:', err.message);
      }
    };
    fetchNetworkInfo();
  }, []);

  const handleCopyUrl = () => {
    if (networkInfo?.mobileBaseUrl) {
      navigator.clipboard.writeText(networkInfo.mobileBaseUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-900 text-slate-100 font-sans">
      {/* Left Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto print:overflow-visible">
        {/* Top Navbar Header */}
        <header className="h-16 border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-10 px-8 flex items-center justify-between print:hidden">
          <div>
            <h2 className="text-base font-bold text-white tracking-tight">{currentMeta.title}</h2>
            <p className="text-xs text-slate-400">{currentMeta.subtitle}</p>
          </div>

          <div className="flex items-center gap-3">
            {/* Dynamic IP Laptop Badge & Mobile QR Connect Button */}
            <button
              onClick={() => setShowQrModal(true)}
              className="flex items-center gap-2 text-xs bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-3 py-1.5 rounded-lg transition shadow-sm"
              title="Klik untuk membuka QR Koneksi Mobile"
            >
              <Wifi className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
              <span className="font-mono font-medium">
                IP: {networkInfo?.primaryIp || 'Detecting...'}:{networkInfo?.port || 5000}
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] bg-indigo-500/20 text-indigo-200 font-semibold border border-indigo-400/20">
                Hubungkan HP
              </span>
            </button>

            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 bg-slate-800/60 px-3 py-1.5 rounded-lg border border-slate-700/50">
              <Calendar className="w-3.5 h-3.5 text-indigo-400" />
              <span>{todayFormatted}</span>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-500/10 px-2.5 py-1.5 rounded-lg border border-emerald-500/20">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="font-medium">Online</span>
            </div>
          </div>
        </header>

        {/* Page Content View */}
        <main className="flex-1 p-8 bg-slate-950/60 print:p-0 print:bg-white">
          <Outlet />
        </main>
      </div>

      {/* Modal QR Code Hubungkan Mobile App */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl relative text-center">
            <button
              onClick={() => setShowQrModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mx-auto mb-3 text-indigo-400">
              <Smartphone className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-bold text-white">Hubungkan HP ke Server</h3>
            <p className="text-xs text-slate-400 mt-1">
              IP Laptop terdeteksi secara dinamis saat dinyalakan:
            </p>

            <div className="bg-white p-4 rounded-xl inline-block mt-4 shadow-inner">
              <QRCodeSVG
                value={networkInfo?.mobileBaseUrl || 'http://localhost:5000/api'}
                size={180}
                level="M"
              />
            </div>

            <div className="mt-4 p-2.5 bg-slate-800/80 rounded-xl border border-slate-700 text-left">
              <p className="text-[10px] text-slate-400 font-medium">Base URL Mobile:</p>
              <div className="flex items-center justify-between gap-2 mt-1">
                <code className="text-xs text-indigo-300 font-mono truncate">
                  {networkInfo?.mobileBaseUrl || 'http://localhost:5000/api'}
                </code>
                <button
                  onClick={handleCopyUrl}
                  className="px-2 py-1 bg-slate-700 hover:bg-slate-600 rounded text-slate-200 text-xs flex items-center gap-1 shrink-0"
                  title="Salin URL"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Tersalin' : 'Salin'}</span>
                </button>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 mt-3 leading-relaxed">
              💡 Buka aplikasi <b>KEYTIK Mobile</b> di HP, klik ikon ⚙️ atau tombol <b>Scan QR Server</b>, lalu arahkan kamera ke QR di atas!
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminLayout;
