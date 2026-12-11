import 'package:geolocator/geolocator.dart';
import 'package:permission_handler/permission_handler.dart';

class LocationService {
  /// Meminta izin lokasi secara eksplisit melalui permission_handler
  static Future<bool> requestPermission() async {
    final status = await Permission.location.request();
    return status.isGranted;
  }

  /// Mendapatkan koordinat GPS perangkat saat ini (latitude & longitude)
  /// Menggunakan package `geolocator`
  static Future<Position> getCurrentLocation() async {
    bool serviceEnabled;
    LocationPermission permission;

    // 1. Cek apakah layanan GPS / lokasi aktif di perangkat
    serviceEnabled = await Geolocator.isLocationServiceEnabled();
    if (!serviceEnabled) {
      try {
        await Geolocator.openLocationSettings();
      } catch (_) {}
      throw Exception(
        'Layanan lokasi (GPS) pada HP Anda sedang nonaktif. Silakan nyalakan GPS / Lokasi di bilah notifikasi atau pengaturan HP Anda.',
      );
    }

    // 2. Cek izin akses lokasi
    permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
      if (permission == LocationPermission.denied) {
        throw Exception(
          'Izin lokasi GPS belum diaktifkan. Sistem KEYTIK memerlukan izin lokasi untuk memverifikasi Anda berada di Lobi Gedung TIK PNL.',
        );
      }
    }

    if (permission == LocationPermission.deniedForever) {
      throw Exception(
        'Izin lokasi GPS ditolak permanen oleh Android. Silakan buka Pengaturan HP -> Izin Aplikasi -> Lokasi -> Izinkan.',
      );
    }

    // 3. Ambil posisi GPS aktual perangkat saat ini
    try {
      return await Geolocator.getCurrentPosition(
        desiredAccuracy: LocationAccuracy.high,
        timeLimit: const Duration(seconds: 10),
      );
    } catch (_) {
      // Coba ambil posisi terakhir jika timeout
      final lastKnown = await Geolocator.getLastKnownPosition();
      if (lastKnown != null) {
        return lastKnown;
      }
      throw Exception(
        'Gagal membaca sinyal GPS aktual perangkat. Pastikan GPS aktif dan berada di area yang mendapatkan sinyal satelit.',
      );
    }
  }
}
