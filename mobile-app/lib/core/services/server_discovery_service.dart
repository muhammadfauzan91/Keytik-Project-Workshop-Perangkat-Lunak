import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

class ServerDiscoveryService {
  static const int discoveryPort = 5002;
  static const int serverHttpPort = 5000;

  /// Mencari server KEYTIK secara otomatis pada jaringan LAN/Wi-Fi:
  /// 1. Pertama mencoba UDP Broadcast / Beacon pada port 5002.
  /// 2. Jika UDP dibatasi router, melakukan scan cepat pada subnet LAN aktif.
  static Future<String?> autoDiscoverServer({
    Duration timeout = const Duration(seconds: 3),
  }) async {
    // 1. Coba UDP Discovery terlebih dahulu
    try {
      final udpResult = await _discoverViaUdp(timeout: const Duration(seconds: 2));
      if (udpResult != null && udpResult.isNotEmpty) {
        debugPrint('[Discovery] Server ditemukan via UDP: $udpResult');
        return udpResult;
      }
    } catch (e) {
      debugPrint('[Discovery] UDP discovery error: $e');
    }

    // 2. Fallback: Subnet ping probe (jika di Android/HP fisik)
    try {
      final probeResult = await _probeSubnetHosts();
      if (probeResult != null && probeResult.isNotEmpty) {
        debugPrint('[Discovery] Server ditemukan via subnet probe: $probeResult');
        return probeResult;
      }
    } catch (e) {
      debugPrint('[Discovery] Subnet probe error: $e');
    }

    return null;
  }

  /// UDP Discovery: Kirim pesan broadcast KEYTIK_DISCOVER dan dengarkan respons
  static Future<String?> _discoverViaUdp({required Duration timeout}) async {
    RawDatagramSocket? socket;
    try {
      socket = await RawDatagramSocket.bind(
        InternetAddress.anyIPv4,
        0,
        reuseAddress: true,
      );
      socket.broadcastEnabled = true;

      final completer = Completer<String?>();

      socket.listen((event) {
        if (event == RawSocketEvent.read) {
          final datagram = socket?.receive();
          if (datagram != null) {
            try {
              final text = utf8.decode(datagram.data);
              if (text.contains('keytik-server')) {
                final json = jsonDecode(text) as Map<String, dynamic>;
                final baseUrl = json['baseUrl'] as String?;
                if (baseUrl != null && !completer.isCompleted) {
                  completer.complete(baseUrl);
                }
              }
            } catch (_) {}
          }
        }
      });

      // Kirim probe broadcast ke jaringan
      final probeMsg = utf8.encode('KEYTIK_DISCOVER');
      socket.send(
        probeMsg,
        InternetAddress('255.255.255.255'),
        discoveryPort,
      );

      // Tunggu respons hingga batas timeout
      final result = await completer.future.timeout(
        timeout,
        onTimeout: () => null,
      );

      return result;
    } catch (_) {
      return null;
    } finally {
      socket?.close();
    }
  }

  /// Memeriksa daftar kandidat IP umum atau subnet lokal HP
  static Future<String?> _probeSubnetHosts() async {
    final candidateHosts = <String>[
      '192.168.1.111', // IP terkini laptop
      '192.168.1.9',   // IP sebelumnya
      '10.0.2.2',     // Emulator Android
      'localhost',    // Web / Desktop
    ];

    // Tambahkan IP host dari subnet Wi-Fi perangkat jika tersedia
    try {
      final interfaces = await NetworkInterface.list(
        type: InternetAddressType.IPv4,
        includeLoopback: false,
      );
      for (final iface in interfaces) {
        for (final addr in iface.addresses) {
          final parts = addr.address.split('.');
          if (parts.length == 4) {
            final subnetPrefix = '${parts[0]}.${parts[1]}.${parts[2]}';
            // Coba beberapa host umum di subnet yang sama
            candidateHosts.add('$subnetPrefix.1');
            candidateHosts.add('$subnetPrefix.2');
            candidateHosts.add('$subnetPrefix.100');
            candidateHosts.add('$subnetPrefix.101');
            candidateHosts.add('$subnetPrefix.111');
          }
        }
      }
    } catch (_) {}

    // Jalankan probe paralel dengan timeout singkat (600ms per host)
    final probeFutures = candidateHosts.toSet().map((host) async {
      final url = 'http://$host:$serverHttpPort/api';
      try {
        final res = await http.get(Uri.parse(url)).timeout(
          const Duration(milliseconds: 700),
        );
        if (res.statusCode == 200 && res.body.contains('KEYTIK')) {
          return url;
        }
      } catch (_) {}
      return null;
    });

    final results = await Future.wait(probeFutures);
    for (final r in results) {
      if (r != null) return r;
    }

    return null;
  }
}
