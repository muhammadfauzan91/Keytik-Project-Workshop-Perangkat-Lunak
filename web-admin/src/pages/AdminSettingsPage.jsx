import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Shield,
  User,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Save,
  Check,
  Building2,
  ShieldCheck,
  RefreshCw,
  MapPin,
  Navigation,
  Compass,
  Layers,
  Radio,
  Sliders,
  Info,
  Maximize2,
  CheckCircle
} from 'lucide-react';

// Custom Marker Icon SVG untuk Leaflet agar bebas dari masalah asset path Vite
const customPinIcon = L.divIcon({
  className: 'custom-leaflet-pin',
  html: `
    <div style="
      background: linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%);
      color: white;
      width: 38px;
      height: 38px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 14px rgba(37, 99, 235, 0.45);
      border: 2.5px solid #FFFFFF;
    ">
      <svg style="transform: rotate(45deg); width: 20px; height: 20px;" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
      </svg>
    </div>
  `,
  iconSize: [38, 38],
  iconAnchor: [19, 38],
  popupAnchor: [0, -38]
});

const AdminSettingsPage = () => {
  const { user, updateProfileState } = useAuth();

  // Tab State: 'geofence' | 'account'
  const [activeTab, setActiveTab] = useState('geofence');

  // ========================================================
  // STATE GEOFENCING & LOKASI
  // ========================================================
  const [namaLokasi, setNamaLokasi] = useState('Lobi Gedung TIK PNL');
  const [latitude, setLatitude] = useState('5.120536');
  const [longitude, setLongitude] = useState('97.156500');
  const [radiusMeter, setRadiusMeter] = useState(50);
  const [isActive, setIsActive] = useState(true);
  const [pasteInput, setPasteInput] = useState('');

  const [loadingGeo, setLoadingGeo] = useState(true);
  const [savingGeo, setSavingGeo] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [geoSuccess, setGeoSuccess] = useState('');
  const [geoError, setGeoError] = useState('');

  // Leaflet Map Refs
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);

  // ========================================================
  // STATE AKUN & PASSWORD ADMIN
  // ========================================================
  const [identifier, setIdentifier] = useState(user?.identifier || '');
  const [nama, setNama] = useState(user?.nama || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError, setProfileError] = useState('');

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // 1. Fetch Pengaturan Lokasi dari Backend saat awal
  const fetchLocationSettings = async () => {
    try {
      setLoadingGeo(true);
      setGeoError('');
      const res = await api.get('/settings/location');
      if (res.data.success && res.data.data) {
        const d = res.data.data;
        setNamaLokasi(d.nama_lokasi || 'Lobi Gedung TIK PNL');
        setLatitude(String(d.latitude));
        setLongitude(String(d.longitude));
        setRadiusMeter(d.radius_meter || 50);
        setIsActive(Boolean(d.is_active));
      }
    } catch (err) {
      setGeoError(err.response?.data?.message || 'Gagal mengambil pengaturan lokasi dari database.');
    } finally {
      setLoadingGeo(false);
    }
  };

  useEffect(() => {
    fetchLocationSettings();
  }, []);

  // 2. Inisialisasi Peta Leaflet saat tab 'geofence' aktif
  useEffect(() => {
    if (activeTab !== 'geofence' || loadingGeo || !mapContainerRef.current) return;

    const latNum = parseFloat(latitude) || 5.120536;
    const lngNum = parseFloat(longitude) || 97.156500;
    const radNum = parseInt(radiusMeter, 10) || 50;

    // Jika peta belum dibuat, inisialisasi
    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [latNum, lngNum],
        zoom: 18,
        zoomControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);

      // Marker Titik Pusat (Bisa di-drag)
      const marker = L.marker([latNum, lngNum], {
        icon: customPinIcon,
        draggable: true,
      }).addTo(map);

      marker.bindPopup(`<b>${namaLokasi}</b><br>Titik Pusat Geofence`).openPopup();

      // Lingkaran Radius Geofence (Radius Meter)
      const circle = L.circle([latNum, lngNum], {
        radius: radNum,
        color: '#2563EB',
        fillColor: '#3B82F6',
        fillOpacity: 0.22,
        weight: 2.5,
      }).addTo(map);

      // Event saat Marker digeser (dragend)
      marker.on('dragend', (e) => {
        const pos = e.target.getLatLng();
        setLatitude(pos.lat.toFixed(6));
        setLongitude(pos.lng.toFixed(6));
      });

      // Event saat Peta diklik langsung
      map.on('click', (e) => {
        const { lat: clickLat, lng: clickLng } = e.latlng;
        setLatitude(clickLat.toFixed(6));
        setLongitude(clickLng.toFixed(6));
      });

      mapInstanceRef.current = map;
      markerRef.current = marker;
      circleRef.current = circle;
    } else {
      // Invalidate size agar render optimal saat switch tab
      setTimeout(() => {
        mapInstanceRef.current?.invalidateSize();
      }, 200);
    }

    return () => {
      // Cleanup saat unmount total
    };
  }, [activeTab, loadingGeo]);

  // 3. Sinkronisasi Marker & Lingkaran Radius saat Koordinat atau Radius Berubah
  useEffect(() => {
    if (!mapInstanceRef.current || !markerRef.current || !circleRef.current) return;

    const latNum = parseFloat(latitude);
    const lngNum = parseFloat(longitude);
    const radNum = parseInt(radiusMeter, 10);

    if (!isNaN(latNum) && !isNaN(lngNum)) {
      const latLng = [latNum, lngNum];
      markerRef.current.setLatLng(latLng);
      markerRef.current.setPopupContent(`<b>${namaLokasi}</b><br>Radius: ${radNum} meter`);

      if (!isNaN(radNum) && radNum > 0) {
        circleRef.current.setLatLng(latLng);
        circleRef.current.setRadius(radNum);
        circleRef.current.setStyle({
          color: isActive ? '#2563EB' : '#94A3B8',
          fillColor: isActive ? '#3B82F6' : '#CBD5E1',
          fillOpacity: isActive ? 0.22 : 0.15,
        });
      }

      mapInstanceRef.current.panTo(latLng);
    }
  }, [latitude, longitude, radiusMeter, isActive, namaLokasi]);

  // Handle Tempel Koordinat dari Google Maps (format: lat, lng)
  const handlePasteCoordinates = (val) => {
    setPasteInput(val);
    const match = val.match(/([-+]?[0-9]*\.?[0-9]+)\s*,\s*([-+]?[0-9]*\.?[0-9]+)/);
    if (match) {
      const pLat = parseFloat(match[1]);
      const pLng = parseFloat(match[2]);
      if (!isNaN(pLat) && !isNaN(pLng)) {
        setLatitude(pLat.toFixed(6));
        setLongitude(pLng.toFixed(6));
        setGeoSuccess(`Berhasil mem-parsing koordinat: ${pLat.toFixed(6)}, ${pLng.toFixed(6)}`);
        setGeoError('');
      }
    }
  };

  // Handle Ambil Lokasi GPS Saat Ini dari Browser
  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Browser Anda tidak mendukung pendeteksian lokasi GPS (Geolocation API).');
      return;
    }

    setGettingLocation(true);
    setGeoError('');
    setGeoSuccess('');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const userLat = pos.coords.latitude.toFixed(6);
        const userLng = pos.coords.longitude.toFixed(6);
        setLatitude(userLat);
        setLongitude(userLng);
        setGettingLocation(false);
        setGeoSuccess(`Lokasi GPS perangkat berhasil dideteksi: ${userLat}, ${userLng} (Akurasi: ±${Math.round(pos.coords.accuracy)}m)`);
      },
      (err) => {
        setGettingLocation(false);
        setGeoError(`Gagal mendeteksi lokasi GPS: ${err.message}. Pastikan izin lokasi aktif di browser.`);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  // Preset Lokasi Cepat
  const applyPreset = (presetName, presetLat, presetLng, presetRad = 50) => {
    setNamaLokasi(presetName);
    setLatitude(presetLat);
    setLongitude(presetLng);
    setRadiusMeter(presetRad);
    setGeoSuccess(`Preset '${presetName}' diterapkan.`);
  };

  // Handle Simpan Pengaturan Geofencing ke Backend
  const handleSaveGeofence = async (e) => {
    e.preventDefault();
    setGeoError('');
    setGeoSuccess('');

    const latNum = parseFloat(latitude);
    const lngNum = parseFloat(longitude);
    const radNum = parseInt(radiusMeter, 10);

    if (isNaN(latNum) || latNum < -90 || latNum > 90) {
      setGeoError('Nilai Latitude tidak valid (harus antara -90 dan 90).');
      return;
    }
    if (isNaN(lngNum) || lngNum < -180 || lngNum > 180) {
      setGeoError('Nilai Longitude tidak valid (harus antara -180 dan 180).');
      return;
    }
    if (isNaN(radNum) || radNum <= 0) {
      setGeoError('Radius harus berupa angka positif dalam meter (minimal 5 meter).');
      return;
    }

    try {
      setSavingGeo(true);
      const res = await api.put('/settings/location', {
        nama_lokasi: namaLokasi.trim(),
        latitude: latNum,
        longitude: lngNum,
        radius_meter: radNum,
        is_active: isActive,
      });

      if (res.data.success) {
        setGeoSuccess(res.data.message || 'Pengaturan Geofencing berhasil disimpan!');
      }
    } catch (err) {
      setGeoError(err.response?.data?.message || 'Gagal menyimpan pengaturan lokasi.');
    } finally {
      setSavingGeo(false);
    }
  };

  // Handle Update Profile Admin
  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    if (!identifier.trim()) {
      setProfileError('Username / NIM / NIP tidak boleh kosong.');
      return;
    }
    if (!nama.trim()) {
      setProfileError('Nama lengkap tidak boleh kosong.');
      return;
    }

    try {
      setSavingProfile(true);
      const res = await api.put('/users/admin/profile', {
        identifier: identifier.trim(),
        nama: nama.trim(),
      });

      if (res.data.success) {
        setProfileSuccess(res.data.message || 'Profil berhasil diperbarui!');
        updateProfileState({
          identifier: res.data.data.identifier,
          nama: res.data.data.nama,
        });
      }
    } catch (err) {
      setProfileError(err.response?.data?.message || 'Gagal memperbarui profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  // Handle Update Password Admin
  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (!oldPassword) {
      setPasswordError('Password lama wajib diisi.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setPasswordError('Password baru minimal harus 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi password baru tidak cocok.');
      return;
    }

    try {
      setSavingPassword(true);
      const res = await api.put('/users/admin/profile', {
        old_password: oldPassword,
        new_password: newPassword,
      });

      if (res.data.success) {
        setPasswordSuccess('Password akun admin berhasil diubah!');
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch (err) {
      setPasswordError(err.response?.data?.message || 'Gagal mengubah password.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header Profile Summary */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-white/5 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-18 h-18 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-3xl font-extrabold text-blue-200 shadow-inner">
              {user?.nama ? user.nama.charAt(0).toUpperCase() : 'A'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-400/20 text-emerald-300 border border-emerald-400/30 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Administrator Gedung TIK
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border flex items-center gap-1 ${
                  isActive 
                    ? 'bg-blue-400/20 text-blue-200 border-blue-400/30' 
                    : 'bg-amber-400/20 text-amber-200 border-amber-400/30'
                }`}>
                  <Radio className="w-3 h-3" />
                  GPS: {isActive ? `Aktif (${radiusMeter}m)` : 'Bypass (OFF)'}
                </span>
              </div>
              <h2 className="text-2xl font-bold mt-1 text-white tracking-tight">{user?.nama || 'Administrator'}</h2>
              <p className="text-blue-100 text-sm mt-0.5">
                Username: <span className="font-mono font-medium text-white">{user?.identifier || '-'}</span> • Titik Geofence: <span className="text-blue-200 font-semibold">{namaLokasi}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md px-4 py-3 rounded-xl border border-white/15">
            <Building2 className="w-5 h-5 text-blue-300" />
            <div className="text-xs">
              <p className="text-blue-200 font-medium">Instansi</p>
              <p className="font-semibold text-white">Jurusan TIK - Politeknik Negeri Lhokseumawe</p>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="relative z-10 flex gap-2 mt-6 pt-4 border-t border-white/15">
          <button
            onClick={() => setActiveTab('geofence')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              activeTab === 'geofence'
                ? 'bg-white text-indigo-900 shadow-md'
                : 'text-white/80 hover:bg-white/10'
            }`}
          >
            <Compass className="w-4 h-4" />
            Pengaturan Geofencing Lobi (Radius 50m)
          </button>
          <button
            onClick={() => setActiveTab('account')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              activeTab === 'account'
                ? 'bg-white text-indigo-900 shadow-md'
                : 'text-white/80 hover:bg-white/10'
            }`}
          >
            <User className="w-4 h-4" />
            Akun & Keamanan Admin
          </button>
        </div>
      </div>

      {/* ========================================================
          TAB 1: PENGATURAN GEOFENCING LOBI
      ======================================================== */}
      {activeTab === 'geofence' && (
        <div className="space-y-6">
          {/* Feedback Alerts */}
          {geoSuccess && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs flex items-center gap-2.5 shadow-sm animate-fadeIn">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
              <span className="font-medium">{geoSuccess}</span>
            </div>
          )}

          {geoError && (
            <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl text-xs flex items-center gap-2.5 shadow-sm animate-fadeIn">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
              <span className="font-medium">{geoError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Kolom Kiri: Form Kontrol Geofence & Parameter */}
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-blue-50 text-blue-700 rounded-xl">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-800 text-sm">Parameter Geofencing</h3>
                      <p className="text-xs text-slate-500">Koordinat titik pusat & radius lobi</p>
                    </div>
                  </div>
                  {/* Status Badge */}
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}>
                    {isActive ? 'Aktif' : 'Bypass'}
                  </span>
                </div>

                <form onSubmit={handleSaveGeofence} className="mt-5 space-y-4">
                  {/* Saklar Toggle Validasi GPS */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold text-slate-800">Aktifkan Validasi GPS</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {isActive
                          ? 'Wajib berada di dalam radius untuk scan QR & pinjam'
                          : 'Validasi GPS dinonaktifkan (mode bebas untuk demo/testing)'}
                      </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={isActive}
                        onChange={(e) => setIsActive(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>

                  {/* Input Tempel Cepat dari Google Maps */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tempel Cepat dari Google Maps (Lat, Lng)
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={pasteInput}
                        onChange={(e) => handlePasteCoordinates(e.target.value)}
                        placeholder="Contoh: 5.120536, 97.156500"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">Salin koordinat dari Google Maps lalu paste di sini untuk mengisi otomatis.</p>
                  </div>

                  {/* Nama Lokasi */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nama Titik Lokasi
                    </label>
                    <input
                      type="text"
                      required
                      value={namaLokasi}
                      onChange={(e) => setNamaLokasi(e.target.value)}
                      placeholder="Lobi Gedung TIK PNL"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                    />
                  </div>

                  {/* Grid Latitude & Longitude */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Latitude <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        step="any"
                        required
                        value={latitude}
                        onChange={(e) => setLatitude(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Longitude <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        step="any"
                        required
                        value={longitude}
                        onChange={(e) => setLongitude(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                      />
                    </div>
                  </div>

                  {/* Radius Meter */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700">
                        Radius Maksimal: <span className="text-blue-600 font-bold">{radiusMeter} meter</span>
                      </label>
                      <span className="text-[11px] text-slate-400">Default: 50 m</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="500"
                      step="5"
                      value={radiusMeter}
                      onChange={(e) => setRadiusMeter(parseInt(e.target.value, 10))}
                      className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />
                    <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                      <span>10m (Ketat)</span>
                      <span>50m (Standar Lobi)</span>
                      <span>150m (Area Gedung)</span>
                      <span>500m</span>
                    </div>
                  </div>

                  {/* Tombol Ambil Lokasi Saya Saat Ini */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={handleGetCurrentLocation}
                      disabled={gettingLocation}
                      className="w-full py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-2 border border-slate-200 disabled:opacity-50"
                    >
                      {gettingLocation ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600" />
                          Mendeteksi GPS Perangkat...
                        </>
                      ) : (
                        <>
                          <Navigation className="w-3.5 h-3.5 text-blue-600" />
                          Gunakan Lokasi Saya Saat Ini (Browser GPS)
                        </>
                      )}
                    </button>
                  </div>

                  {/* Quick Preset Buttons */}
                  <div>
                    <p className="text-[11px] font-semibold text-slate-400 mb-1.5">Preset Titik Cepat:</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => applyPreset('Lobi Gedung TIK PNL', '5.120536', '97.156500', 50)}
                        className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-[11px] font-medium border border-blue-200 transition"
                      >
                        📍 Gedung TIK PNL (50m)
                      </button>
                      <button
                        type="button"
                        onClick={() => applyPreset('Gerbang Utama PNL', '5.119854', '97.155410', 100)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-medium border border-slate-200 transition"
                      >
                        🏛️ Gerbang PNL (100m)
                      </button>
                    </div>
                  </div>

                  {/* Tombol Simpan */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={savingGeo}
                      className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-sm hover:shadow transition flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {savingGeo ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          Menyimpan Pengaturan...
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          Simpan Pengaturan Geofencing
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* Kolom Kanan: Peta Interaktif Leaflet OpenStreetMap */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
                  <div className="flex items-center gap-2">
                    <Compass className="w-4 h-4 text-blue-600" />
                    <h3 className="font-bold text-slate-800 text-xs">Peta Visual Interaktif (OpenStreetMap)</h3>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block"></span>
                    <span>Klik atau geser pin untuk mengubah koordinat</span>
                  </div>
                </div>

                {/* Leaflet Map Canvas */}
                <div className="mt-4 relative rounded-xl overflow-hidden border border-slate-200 shadow-inner">
                  <div
                    ref={mapContainerRef}
                    style={{ height: '440px', width: '100%', zIndex: 1 }}
                  />

                  {/* Overlay Badge di Pojok Peta */}
                  <div className="absolute top-3 right-3 z-[1000] bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-200 shadow-sm text-xs space-y-0.5 pointer-events-none">
                    <p className="font-bold text-slate-800 text-[11px]">Radius: {radiusMeter} meter</p>
                    <p className="text-[10px] text-slate-500 font-mono">{latitude}, {longitude}</p>
                  </div>

                  {/* Mode Bypass Banner jika GPS OFF */}
                  {!isActive && (
                    <div className="absolute bottom-3 left-3 right-3 z-[1000] bg-amber-500/90 backdrop-blur-md text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-md flex items-center justify-between pointer-events-none">
                      <span className="flex items-center gap-2">
                        <Info className="w-4 h-4 shrink-0" />
                        Validasi GPS Dinonaktifkan: Mahasiswa/Dosen dapat meminjam tanpa batasan jarak.
                      </span>
                    </div>
                  )}
                </div>

                {/* Petunjuk Penggunaan */}
                <div className="mt-3 p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
                  <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <div className="text-[11px] leading-relaxed">
                    Lingkaran biru di peta merepresentasikan <b>radius geofence {radiusMeter} meter</b> di sekitar Lobi TIK. Pengguna mobile di luar lingkaran ini akan otomatis ditolak oleh sistem dengan notifikasi jarak real-time, kecuali jika saklar di sebelah kiri dimatikan.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 2: AKUN & KEAMANAN ADMIN
      ======================================================== */}
      {activeTab === 'account' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Form 1: Ubah Informasi Profil */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 hover:shadow-md transition">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="p-2.5 bg-blue-50 text-blue-700 rounded-xl">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-800">Ubah Data Akun</h3>
                <p className="text-xs text-slate-500">Perbarui username login dan nama lengkap admin</p>
              </div>
            </div>

            {profileSuccess && (
              <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{profileSuccess}</span>
              </div>
            )}

            {profileError && (
              <div className="mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{profileError}</span>
              </div>
            )}

            <form onSubmit={handleUpdateProfile} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Username / Identifier Login <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Contoh: admin atau NIP"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                />
                <p className="text-[11px] text-slate-400 mt-1">Username ini digunakan untuk login ke Web Dashboard Admin.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap Admin <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Contoh: Administrator Laboratorium TIK"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Role Hak Akses
                </label>
                <input
                  type="text"
                  disabled
                  value="Administrator (Superuser)"
                  className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-sm text-slate-500 cursor-not-allowed"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-xl shadow-sm hover:shadow transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {savingProfile ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Simpan Perubahan Akun
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Form 2: Ganti Password */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 hover:shadow-md transition">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="p-2.5 bg-indigo-50 text-indigo-700 rounded-xl">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-800">Keamanan & Password</h3>
                <p className="text-xs text-slate-500">Perbarui kata sandi akun untuk menjaga keamanan sistem</p>
              </div>
            </div>

            {passwordSuccess && (
              <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{passwordSuccess}</span>
              </div>
            )}

            {passwordError && (
              <div className="mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{passwordError}</span>
              </div>
            )}

            <form onSubmit={handleUpdatePassword} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password Lama <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showOldPassword ? 'text' : 'password'}
                    required
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    placeholder="Masukkan password admin saat ini"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOldPassword(!showOldPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showOldPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password Baru <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Konfirmasi Password Baru <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ketik ulang password baru"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm rounded-xl shadow-sm hover:shadow transition flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {savingPassword ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Memperbarui Password...
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      Ubah Password Sekarang
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminSettingsPage;
