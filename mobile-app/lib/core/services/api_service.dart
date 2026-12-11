import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

class ApiException implements Exception {
  final String message;
  final int? statusCode;

  ApiException(this.message, [this.statusCode]);

  @override
  String toString() => message;
}

class ApiService {
  static const String _tokenKey = 'keytik_mobile_jwt_token';

  // Helper untuk menyimpan token
  static Future<void> saveToken(String token) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_tokenKey, token);
  }

  // Helper untuk mengambil token
  static Future<String?> getToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_tokenKey);
  }

  // Helper untuk menghapus token saat logout
  static Future<void> clearToken() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_tokenKey);
  }

  // Membangun headers dengan Authorization Bearer jika token tersedia
  static Future<Map<String, String>> _getHeaders() async {
    final token = await getToken();
    final headers = <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };

    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }

    return headers;
  }

  // HTTP GET Request
  static Future<Map<String, dynamic>> get(String url) async {
    try {
      final headers = await _getHeaders();
      final response = await http
          .get(Uri.parse(url), headers: headers)
          .timeout(const Duration(seconds: 12));

      return _processResponse(response);
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException('Gagal terhubung ke server KEYTIK: ${e.toString()}');
    }
  }

  // HTTP POST Request
  static Future<Map<String, dynamic>> post(
    String url,
    Map<String, dynamic> body,
  ) async {
    return _sendWithBody('POST', url, body);
  }

  // HTTP PUT Request
  static Future<Map<String, dynamic>> put(
    String url, [
    Map<String, dynamic>? body,
  ]) async {
    return _sendWithBody('PUT', url, body ?? <String, dynamic>{});
  }

  static Future<Map<String, dynamic>> _sendWithBody(
    String method,
    String url,
    Map<String, dynamic> body,
  ) async {
    try {
      final headers = await _getHeaders();
      final uri = Uri.parse(url);
      final encoded = jsonEncode(body);
      final future = method == 'PUT'
          ? http.put(uri, headers: headers, body: encoded)
          : http.post(uri, headers: headers, body: encoded);

      final response = await future.timeout(const Duration(seconds: 12));
      return _processResponse(response);
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException('Gagal terhubung ke server KEYTIK: ${e.toString()}');
    }
  }

  // Helper untuk memproses respons HTTP
  static Map<String, dynamic> _processResponse(http.Response response) {
    try {
      final data = jsonDecode(response.body) as Map<String, dynamic>;

      if (response.statusCode >= 200 && response.statusCode < 300) {
        return data;
      } else {
        final message =
            data['message'] ?? 'Terjadi kesalahan pada permintaan server.';
        throw ApiException(message.toString(), response.statusCode);
      }
    } on FormatException {
      throw ApiException(
        'Format respons dari server tidak valid (Bukan JSON). Status: ${response.statusCode}',
        response.statusCode,
      );
    }
  }
}
