import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../core/constants/api_constants.dart';
import '../../core/services/api_service.dart';

class AuthProvider extends ChangeNotifier {
  static const String _userKey = 'keytik_mobile_user_data';

  Map<String, dynamic>? _user;
  String? _token;
  bool _isLoading = false;
  String? _errorMessage;

  Map<String, dynamic>? get user => _user;
  String? get token => _token;
  bool get isLoading => _isLoading;
  String? get errorMessage => _errorMessage;

  bool get isAuthenticated => _token != null && _user != null;

  // Getters profil pengguna
  String get nama => _user?['nama'] ?? 'Pengguna KEYTIK';
  String get identifier => _user?['identifier'] ?? '-';
  String get role => _user?['role'] ?? 'mahasiswa';
  String? get prodi => _user?['prodi'];
  int? get semester => _user?['semester'];
  String? get tingkat => _user?['tingkat'];
  String? get kelas => _user?['kelas'];
  String? get noHp => _user?['no_hp'];
  String? get hariPiket => _user?['hari_piket'];

  bool get isMahasiswa => role.toLowerCase() == 'mahasiswa';
  bool get isDosen => role.toLowerCase() == 'dosen';

  // Inisialisasi auth saat aplikasi dibuka
  Future<void> initAuth() async {
    _isLoading = true;
    notifyListeners();

    try {
      final prefs = await SharedPreferences.getInstance();
      _token = await ApiService.getToken();
      final userString = prefs.getString(_userKey);

      if (_token != null && userString != null) {
        _user = jsonDecode(userString) as Map<String, dynamic>;

        // Verifikasi keaslian sesi dengan memanggil /auth/profile
        try {
          final profileRes = await ApiService.get(ApiConstants.profile);
          if (profileRes['success'] == true) {
            _user = profileRes['data'] as Map<String, dynamic>;
            await prefs.setString(_userKey, jsonEncode(_user));
          }
        } catch (_) {
          // Jika token kedaluwarsa atau error koneksi
        }
      }
    } catch (e) {
      debugPrint('Error initAuth: $e');
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  // Fungsi Login NIM / NIP
  Future<bool> login(String identifier, String password) async {
    _isLoading = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final response = await ApiService.post(ApiConstants.login, {
        'identifier': identifier.trim(),
        'password': password,
      });

      if (response['success'] == true) {
        final data = response['data'] as Map<String, dynamic>;
        final jwtToken = data['token'] as String;
        final userData = data['user'] as Map<String, dynamic>;

        // Aplikasi Mobile ditujukan khusus untuk Mahasiswa & Dosen
        final userRole = userData['role']?.toString().toLowerCase();
        if (userRole != 'mahasiswa' && userRole != 'dosen') {
          throw ApiException(
            'Aplikasi mobile ini khusus untuk Mahasiswa & Dosen. Akun Administrator silakan gunakan Web Dashboard Admin.',
          );
        }

        // Simpan token & user
        await ApiService.saveToken(jwtToken);
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString(_userKey, jsonEncode(userData));

        _token = jwtToken;
        _user = userData;
        _isLoading = false;
        notifyListeners();
        return true;
      } else {
        throw ApiException(response['message'] ?? 'Login gagal.');
      }
    } catch (e) {
      _errorMessage = e.toString();
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }

  // Fungsi Logout
  Future<void> logout() async {
    await ApiService.clearToken();
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_userKey);

    _token = null;
    _user = null;
    _errorMessage = null;
    notifyListeners();
  }
}
