import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:permission_handler/permission_handler.dart';

import '../../core/constants/api_constants.dart';
import '../../core/services/api_service.dart';
import '../../core/services/location_service.dart';
import 'borrow_form_screen.dart';

enum QrScanMode { pinjam, kembali }

class ScanQrScreen extends StatefulWidget {
  final QrScanMode mode;
  final int? transaksiId; // Wajib jika mode == kembali
  final Map<String, dynamic>? prefillData; // Opsional: isi otomatis dari Jadwal Kelas

  const ScanQrScreen({
    super.key,
    required this.mode,
    this.transaksiId,
    this.prefillData,
  });

  @override
  State<ScanQrScreen> createState() => _ScanQrScreenState();
}

class _ScanQrScreenState extends State<ScanQrScreen> with WidgetsBindingObserver {
  MobileScannerController? _controller;
  Key _scannerKey = UniqueKey();
  bool _isCheckingPermission = true;
  bool _hasCameraPermission = false;
  bool _isPermanentlyDenied = false;
  bool _isProcessing = false;
  final TextEditingController _manualTokenController = TextEditingController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _checkPermissionAndInit(requestIfDenied: true);
  }

  void _initController() {
    _scannerKey = UniqueKey();
    _controller = MobileScannerController(
      detectionSpeed: DetectionSpeed.noDuplicates,
      // Pada Web/Laptop gunakan kamera depan (webcam), di HP gunakan kamera belakang
      facing: kIsWeb ? CameraFacing.front : CameraFacing.back,
      // Khusus scan QR: hindari beban memuat model barcode lain agar native CameraX tidak crash
      formats: const [BarcodeFormat.qrCode],
      // Resolusi standar 720p HD agar stabil di berbagai chipset Android
      cameraResolution: kIsWeb ? null : const Size(1280, 720),
      torchEnabled: false,
    );
  }

  Future<void> _checkPermissionAndInit({bool requestIfDenied = true}) async {
    setState(() {
      _isCheckingPermission = true;
    });

    // Pada Flutter Web di browser Chrome/Edge, browser menangani izin kamera via WebRTC
    if (kIsWeb) {
      _initController();
      if (!mounted) return;
      setState(() {
        _hasCameraPermission = true;
        _isPermanentlyDenied = false;
        _isCheckingPermission = false;
      });
      return;
    }

    // 1. Cek & minta izin Kamera
    var cameraStatus = await Permission.camera.status;
    if (!cameraStatus.isGranted && requestIfDenied && !cameraStatus.isPermanentlyDenied) {
      cameraStatus = await Permission.camera.request();
    }

    // 2. Minta izin Lokasi (GPS) secara bersamaan agar pengguna tidak bingung
    var locationStatus = await Permission.location.status;
    if (!locationStatus.isGranted && requestIfDenied && !locationStatus.isPermanentlyDenied) {
      locationStatus = await Permission.location.request();
    }

    if (!mounted) return;

    if (cameraStatus.isGranted) {
      _initController();
      setState(() {
        _hasCameraPermission = true;
        _isPermanentlyDenied = false;
        _isCheckingPermission = false;
      });
    } else {
      setState(() {
        _hasCameraPermission = false;
        _isPermanentlyDenied = cameraStatus.isPermanentlyDenied;
        _isCheckingPermission = false;
      });
    }
  }

  Future<void> _restartCamera() async {
    setState(() {
      _isCheckingPermission = true;
    });

    try {
      await _controller?.stop();
      await _controller?.dispose();
    } catch (_) {}
    _controller = null;

    // Tunggu jeda 250ms agar native Android CameraProvider benar-benar melepaskan handle hardware
    await Future.delayed(const Duration(milliseconds: 250));

    if (!mounted) return;

    if (kIsWeb) {
      _initController();
      setState(() {
        _hasCameraPermission = true;
        _isCheckingPermission = false;
      });
      return;
    }

    final status = await Permission.camera.status;
    if (!mounted) return;
    if (status.isPermanentlyDenied) {
      setState(() {
        _hasCameraPermission = false;
        _isPermanentlyDenied = true;
        _isCheckingPermission = false;
      });
      showDialog(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Izin Kamera Diblokir'),
          content: const Text(
            'Akses kamera ditolak oleh sistem Android. Buka Pengaturan Aplikasi untuk mengaktifkan izin Kamera secara manual.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Batal'),
            ),
            ElevatedButton(
              onPressed: () {
                Navigator.pop(ctx);
                openAppSettings();
              },
              child: const Text('Buka Pengaturan'),
            ),
          ],
        ),
      );
      return;
    }

    await _checkPermissionAndInit(requestIfDenied: true);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    super.didChangeAppLifecycleState(state);
    if (kIsWeb) return;

    // JANGAN stop kamera pada AppLifecycleState.inactive (saat dialog izin sistem muncul)!
    // Hanya hentikan saat aplikasi benar-benar di-pause (background), dan nyalakan saat resume.
    if (state == AppLifecycleState.resumed) {
      if (_controller != null && _hasCameraPermission && !(_controller!.value.isRunning)) {
        _controller?.start().catchError((_) {});
      }
    } else if (state == AppLifecycleState.paused) {
      _controller?.stop().catchError((_) {});
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _controller?.dispose();
    _manualTokenController.dispose();
    super.dispose();
  }

  // Proses validasi token QR yang didapat (dari Scanner atau Input Manual)
  Future<void> _processQrToken(String rawToken) async {
    if (_isProcessing) return;
    setState(() => _isProcessing = true);

    final token = rawToken.trim();
    if (token.isEmpty) {
      _showError('Token QR tidak boleh kosong.');
      setState(() => _isProcessing = false);
      return;
    }

    try {
      // 1. Ambil koordinat GPS saat ini (via Geolocator)
      final position = await LocationService.getCurrentLocation();

      if (widget.mode == QrScanMode.pinjam) {
        // Mode Pinjam: Panggil /borrow/validate-qr
        final res = await ApiService.post(ApiConstants.validateQr, {
          'token_pinjam': token,
          'latitude': position.latitude,
          'longitude': position.longitude,
        });

        if (res['success'] == true && mounted) {
          Navigator.pushReplacement(
            context,
            MaterialPageRoute(
              builder: (_) => BorrowFormScreen(
                tokenPinjam: token,
                latitude: position.latitude,
                longitude: position.longitude,
                validationData: res['data'] as Map<String, dynamic>,
                prefillData: widget.prefillData,
              ),
            ),
          );
        }
      } else {
        // Mode Kembali: Panggil /return/scan
        if (widget.transaksiId == null) {
          throw ApiException(
            'ID Transaksi tidak ditemukan untuk proses pengembalian.',
          );
        }

        final res = await ApiService.post(ApiConstants.scanReturn, {
          'token_kembali': token,
          'transaksi_id': widget.transaksiId,
          'latitude': position.latitude,
          'longitude': position.longitude,
        });

        if (res['success'] == true && mounted) {
          await showDialog(
            context: context,
            barrierDismissible: false,
            builder: (ctx) => AlertDialog(
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(18),
              ),
              title: const Row(
                children: [
                  Icon(Icons.check_circle_rounded, color: Colors.green),
                  SizedBox(width: 8),
                  Text('Scan Pengembalian Berhasil!'),
                ],
              ),
              content: Text(
                res['message'] ??
                    'Pengembalian berhasil diajukan! Status transaksi kini: "Menunggu Verifikasi". Silakan serahkan kunci fisik ke meja admin Lobi TIK.',
                style: const TextStyle(fontSize: 13),
              ),
              actions: [
                ElevatedButton(
                  onPressed: () => Navigator.pop(ctx),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.indigo,
                    foregroundColor: Colors.white,
                  ),
                  child: const Text('Kembali ke Dashboard'),
                ),
              ],
            ),
          );

          if (mounted) {
            Navigator.pop(context, true);
          }
        }
      }
    } catch (e) {
      _showError(e.toString());
    } finally {
      if (mounted) {
        setState(() => _isProcessing = false);
      }
    }
  }

  void _showError(String message) {
    final isGeofenceError =
        message.contains('di luar radius') || message.contains('radius');

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Row(
          children: [
            Icon(
              isGeofenceError
                  ? Icons.location_off_rounded
                  : Icons.error_outline_rounded,
              color: Colors.red,
            ),
            const SizedBox(width: 8),
            Text(
              isGeofenceError ? 'Di Luar Radius Lobi TIK' : 'Gagal Memproses QR',
              style: const TextStyle(fontSize: 15),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(message, style: const TextStyle(fontSize: 13)),
            if (isGeofenceError) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: Colors.amber.shade50,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: Colors.amber.shade300),
                ),
                child: const Text(
                  '💡 Tips Pengujian: Untuk menguji di luar kampus (misal dari rumah), Anda dapat menonaktifkan saklar "Validasi GPS" di Web Admin (Pengaturan Admin -> Geofencing Lobi), atau backend sudah diset DEV_BYPASS_GPS=true.',
                  style: TextStyle(fontSize: 11, color: Colors.black87),
                ),
              ),
            ],
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('OK'),
          ),
        ],
      ),
    );
  }

  // Dialog / BottomSheet untuk testing di Emulator / Web (Manual Token Input)
  void _showManualInputDialog() {
    final sampleToken = widget.mode == QrScanMode.pinjam
        ? 'KEYTIK-PINJAM-SAMPLE-001'
        : 'KEYTIK-KEMBALI-SAMPLE-001';

    _manualTokenController.text = sampleToken;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(
          left: 24,
          right: 24,
          top: 24,
          bottom: MediaQuery.of(ctx).viewInsets.bottom + 24,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  widget.mode == QrScanMode.pinjam
                      ? 'Input Token Pinjam (Testing)'
                      : 'Input Token Kembali (Testing)',
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.pop(ctx),
                ),
              ],
            ),
            const SizedBox(height: 6),
            const Text(
              'Gunakan fitur ini jika menguji di Web Browser / Emulator tanpa kamera barcode fisik:',
              style: TextStyle(fontSize: 12, color: Colors.grey),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _manualTokenController,
              decoration: InputDecoration(
                labelText: 'Kode Token QR',
                hintText: sampleToken,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                prefixIcon: const Icon(Icons.qr_code_2_rounded),
              ),
              style: const TextStyle(fontSize: 13, fontFamily: 'monospace'),
            ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              children: [
                ActionChip(
                  label: const Text(
                    'Pakai Sample Seeder',
                    style: TextStyle(fontSize: 11),
                  ),
                  onPressed: () {
                    _manualTokenController.text = sampleToken;
                  },
                ),
              ],
            ),
            const SizedBox(height: 20),
            ElevatedButton(
              onPressed: () {
                final token = _manualTokenController.text.trim();
                Navigator.pop(ctx);
                _processQrToken(token);
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF4F46E5),
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 14),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              child: const Text('Proses Token Manual'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final title = widget.mode == QrScanMode.pinjam
        ? 'Scan QR Peminjaman'
        : 'Scan QR Pengembalian';

    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        iconTheme: const IconThemeData(color: Colors.white),
        title: Text(
          title,
          style: const TextStyle(
            color: Colors.white,
            fontSize: 16,
            fontWeight: FontWeight.bold,
          ),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh_rounded, color: Colors.white),
            tooltip: 'Muat Ulang Kamera',
            onPressed: _restartCamera,
          ),
          if (!kIsWeb)
            IconButton(
              icon: const Icon(Icons.flash_on_rounded, color: Colors.white),
              tooltip: 'Senter',
              onPressed: () => _controller?.toggleTorch(),
            ),
          IconButton(
            icon: const Icon(
              Icons.flip_camera_ios_rounded,
              color: Colors.white,
            ),
            tooltip: 'Balik Kamera',
            onPressed: () => _controller?.switchCamera(),
          ),
        ],
      ),
      body: Stack(
        children: [
          // KONDISI 1: Sedang Memeriksa Izin Kamera & Lokasi
          if (_isCheckingPermission)
            const Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  CircularProgressIndicator(color: Colors.white),
                  SizedBox(height: 16),
                  Text(
                    'Menyiapkan Sensor Kamera & GPS...',
                    style: TextStyle(color: Colors.white70, fontSize: 13),
                  ),
                ],
              ),
            )

          // KONDISI 2: Izin Kamera Belum Diberikan (Tampilan Bersih & Rapi Tanpa Bingkai Menumpuk)
          else if (!_hasCameraPermission)
            Center(
              child: Container(
                margin: const EdgeInsets.symmetric(horizontal: 28),
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: const Color(0xFF0F172A).withValues(alpha: 0.95),
                  borderRadius: BorderRadius.circular(22),
                  border: Border.all(color: Colors.white24),
                  boxShadow: const [
                    BoxShadow(
                      color: Colors.black54,
                      blurRadius: 20,
                      offset: Offset(0, 8),
                    ),
                  ],
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: const Color(0xFFEF4444).withValues(alpha: 0.15),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.videocam_off_rounded,
                        color: Color(0xFFEF4444),
                        size: 42,
                      ),
                    ),
                    const SizedBox(height: 16),
                    const Text(
                      'Izin Kamera & Lokasi Diperlukan',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 17,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'KEYTIK memerlukan akses kamera untuk scan QR dan izin GPS untuk memvalidasi posisi Anda di Lobi Gedung TIK.',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: Colors.white70,
                        fontSize: 13,
                        height: 1.4,
                      ),
                    ),
                    const SizedBox(height: 20),
                    ElevatedButton.icon(
                      onPressed: _restartCamera,
                      icon: const Icon(Icons.camera_alt_rounded, size: 18),
                      label: const Text('Aktifkan Kamera Sekarang'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF4F46E5),
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(
                          horizontal: 20,
                          vertical: 12,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                    if (_isPermanentlyDenied) ...[
                      const SizedBox(height: 10),
                      OutlinedButton.icon(
                        onPressed: () => openAppSettings(),
                        icon: const Icon(Icons.settings_outlined, size: 16),
                        label: const Text('Buka Pengaturan Izin HP'),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: Colors.white,
                          side: const BorderSide(color: Colors.white30),
                        ),
                      ),
                    ],
                    const SizedBox(height: 10),
                    TextButton.icon(
                      onPressed: _showManualInputDialog,
                      icon: const Icon(Icons.keyboard_alt_outlined, size: 16),
                      label: const Text('Atau Input Token Manual'),
                      style: TextButton.styleFrom(
                        foregroundColor: Colors.white70,
                      ),
                    ),
                  ],
                ),
              ),
            )

          // KONDISI 3: Izin Sudah Diberikan & Kamera Beroperasi
          else if (_controller != null) ...[
            // 1. Fullscreen Camera View (Positioned.fill penting agar HTML Video View di Web/Android merentang penuh)
            Positioned.fill(
              child: MobileScanner(
                key: _scannerKey,
                controller: _controller!,
                errorBuilder: (context, error, child) {
                  final detailMsg = error.errorDetails?.message;
                  final errorText = detailMsg != null && detailMsg.isNotEmpty
                      ? '${error.errorCode.name}: $detailMsg'
                      : error.errorCode.name;

                  return Center(
                    child: Container(
                      margin: const EdgeInsets.symmetric(horizontal: 28),
                      padding: const EdgeInsets.all(22),
                      decoration: BoxDecoration(
                        color: const Color(0xFF0F172A).withValues(alpha: 0.95),
                        borderRadius: BorderRadius.circular(22),
                        border: Border.all(color: Colors.white24),
                        boxShadow: const [
                          BoxShadow(
                            color: Colors.black54,
                            blurRadius: 20,
                            offset: Offset(0, 8),
                          ),
                        ],
                      ),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            padding: const EdgeInsets.all(14),
                            decoration: BoxDecoration(
                              color: const Color(0xFFEF4444).withValues(alpha: 0.15),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(
                              Icons.videocam_off_rounded,
                              color: Color(0xFFEF4444),
                              size: 38,
                            ),
                          ),
                          const SizedBox(height: 14),
                          const Text(
                            'Sensor Kamera Belum Siap',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 16,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            'Kendala sensor: $errorText.\nKlik tombol di bawah untuk menyalakan ulang sensor kamera:',
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              color: Colors.white70,
                              fontSize: 12,
                              height: 1.4,
                            ),
                          ),
                          const SizedBox(height: 18),
                          ElevatedButton.icon(
                            onPressed: _restartCamera,
                            icon: const Icon(Icons.refresh_rounded, size: 18),
                            label: const Text('Muat Ulang Sensor Kamera'),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: const Color(0xFF4F46E5),
                              foregroundColor: Colors.white,
                              padding: const EdgeInsets.symmetric(
                                horizontal: 20,
                                vertical: 12,
                              ),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                          ),
                          if (!kIsWeb) ...[
                            const SizedBox(height: 8),
                            OutlinedButton.icon(
                              onPressed: () => openAppSettings(),
                              icon: const Icon(Icons.settings_outlined, size: 16),
                              label: const Text('Buka Pengaturan HP'),
                              style: OutlinedButton.styleFrom(
                                foregroundColor: Colors.white,
                                side: const BorderSide(color: Colors.white30),
                              ),
                            ),
                          ],
                          const SizedBox(height: 8),
                          TextButton.icon(
                            onPressed: _showManualInputDialog,
                            icon: const Icon(Icons.keyboard_alt_outlined, size: 16),
                            label: const Text('Atau Input Token Manual'),
                            style: TextButton.styleFrom(
                              foregroundColor: Colors.white70,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
                onDetect: (capture) {
                  final barcodes = capture.barcodes;
                  for (final barcode in barcodes) {
                    if (barcode.rawValue != null) {
                      _processQrToken(barcode.rawValue!);
                      break;
                    }
                  }
                },
              ),
            ),

            // 2. Frame Kotak Pemindai QR (Hanya Tampil saat Kamera Aktif)
            Center(
              child: Container(
                width: 250,
                height: 250,
                decoration: BoxDecoration(
                  border: Border.all(
                    color: widget.mode == QrScanMode.pinjam
                        ? const Color(0xFF6366F1)
                        : const Color(0xFF10B981),
                    width: 3,
                  ),
                  borderRadius: BorderRadius.circular(20),
                ),
              ),
            ),

            // 3. Banner Instruksi di Bagian Atas
            Positioned(
              top: 20,
              left: 24,
              right: 24,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                decoration: BoxDecoration(
                  color: Colors.black.withValues(alpha: 0.7),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: Colors.white24),
                ),
                child: Text(
                  widget.mode == QrScanMode.pinjam
                      ? 'Arahkan kamera ke QR Peminjaman di meja Lobi Gedung TIK'
                      : 'Arahkan kamera ke QR Pengembalian di meja Lobi Gedung TIK',
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Colors.white, fontSize: 12),
                ),
              ),
            ),
          ],

          // Tombol Bawah (Input Token Manual untuk Emulator / Testing)
          Positioned(
            bottom: 30,
            left: 24,
            right: 24,
            child: Column(
              children: [
                if (_isProcessing)
                  Container(
                    margin: const EdgeInsets.only(bottom: 12),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.black87,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.white,
                          ),
                        ),
                        SizedBox(width: 10),
                        Text(
                          'Memvalidasi Token & Posisi GPS...',
                          style: TextStyle(color: Colors.white, fontSize: 12),
                        ),
                      ],
                    ),
                  ),

                ElevatedButton.icon(
                  onPressed: _isProcessing ? null : _showManualInputDialog,
                  icon: const Icon(Icons.keyboard_alt_outlined),
                  label: const Text('Testing di Emulator / Web? Input Token Manual'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: Colors.white,
                    foregroundColor: const Color(0xFF1E1B4B),
                    padding: const EdgeInsets.symmetric(
                      vertical: 13,
                      horizontal: 20,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                    elevation: 4,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
