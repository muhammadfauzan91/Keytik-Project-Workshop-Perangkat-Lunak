import 'package:shared_preferences/shared_preferences.dart';

class ApiConstants {
  static const String _prefKeyBaseUrl = 'keytik_custom_base_url';

  /// Default URL server lokal backend KEYTIK:
  /// Otomatis mengikuti IP Wi-Fi laptop pengembang saat ini
  static String get defaultBaseUrl => 'http://192.168.1.111:5000/api';

  static String _currentBaseUrl = '';

  static String get baseUrl =>
      _currentBaseUrl.isNotEmpty ? _currentBaseUrl : defaultBaseUrl;

  static Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    _currentBaseUrl = prefs.getString(_prefKeyBaseUrl) ?? defaultBaseUrl;
  }

  static Future<void> setBaseUrl(String newUrl) async {
    _currentBaseUrl = newUrl.trim();
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_prefKeyBaseUrl, _currentBaseUrl);
  }

  static Future<void> resetBaseUrl() async {
    _currentBaseUrl = defaultBaseUrl;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_prefKeyBaseUrl);
  }

  // Auth Endpoints
  static String get login => '$baseUrl/auth/login';
  static String get profile => '$baseUrl/auth/profile';

  // Borrow Endpoints
  static String get validateQr => '$baseUrl/borrow/validate-qr';
  static String get submitBorrow => '$baseUrl/borrow';
  static String get activeBorrowing => '$baseUrl/borrow/active';
  static String get myBorrowHistory => '$baseUrl/borrow/my-history';

  // Return Endpoints
  static String get scanReturn => '$baseUrl/return/scan';

  // Inventory & Jadwal Endpoints
  static String get ruanganList => '$baseUrl/inventory/ruangan';
  static String get infokusList => '$baseUrl/inventory/infokus';
  static String get dosenList => '$baseUrl/borrow/dosen';
  static String get jadwalList => '$baseUrl/jadwal';
  static String get piketHariIni => '$baseUrl/jadwal/piket';

  // Jam Ganti Endpoints (Kelas Pengganti)
  static String get jamGantiList => '$baseUrl/jam-ganti';
  static String get jamGantiAvailableRooms => '$baseUrl/jam-ganti/available-rooms';
  static String jamGantiCancel(int id) => '$baseUrl/jam-ganti/$id/cancel';
}
