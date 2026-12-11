import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/constants/api_constants.dart';
import '../../core/services/api_service.dart';
import '../auth/auth_provider.dart';

class BorrowFormScreen extends StatefulWidget {
  final String tokenPinjam;
  final double latitude;
  final double longitude;
  final Map<String, dynamic> validationData;
  final Map<String, dynamic>? prefillData;

  const BorrowFormScreen({
    super.key,
    required this.tokenPinjam,
    required this.latitude,
    required this.longitude,
    required this.validationData,
    this.prefillData,
  });

  @override
  State<BorrowFormScreen> createState() => _BorrowFormScreenState();
}

class _BorrowFormScreenState extends State<BorrowFormScreen> {
  final _formKey = GlobalKey<FormState>();

  int? _selectedRuanganId;
  int? _selectedInfokusId;
  String? _selectedDosenPengajar;
  final _keperluanController = TextEditingController();
  bool _isSubmitting = false;

  // Daftar Dosen dinamis yang terdaftar di Web Admin / Database
  List<String> _dosenList = [];
  bool _isLoadingDosen = false;

  @override
  void initState() {
    super.initState();
    _initDosenList();
    _applyPrefillData();
  }

  void _applyPrefillData() {
    final prefill = widget.prefillData;
    if (prefill == null) return;

    // 1. Isi otomatis Keperluan (Mata Kuliah)
    final mk = prefill['mata_kuliah']?.toString() ?? '';
    if (mk.isNotEmpty) {
      _keperluanController.text = mk;
    }

    // 2. Pilih otomatis Ruangan jika masih tersedia di daftar ruangan_tersedia
    final prefillRuanganId = int.tryParse(prefill['ruangan_id']?.toString() ?? '');
    if (prefillRuanganId != null) {
      final ruanganList =
          (widget.validationData['ruangan_tersedia'] as List<dynamic>?) ?? [];
      final exists = ruanganList.any((r) => r['id'] == prefillRuanganId);
      if (exists) {
        _selectedRuanganId = prefillRuanganId;
      }
    }

    // 3. Pilih otomatis Dosen Pengajar jika sudah ada di daftar dosen
    _matchPrefillDosen();
  }

  void _matchPrefillDosen() {
    final prefillDosen = widget.prefillData?['dosen_nama']?.toString().trim();
    if (prefillDosen == null || prefillDosen.isEmpty || _dosenList.isEmpty) {
      return;
    }

    for (final d in _dosenList) {
      if (d.toLowerCase() == prefillDosen.toLowerCase()) {
        _selectedDosenPengajar = d;
        return;
      }
    }
  }

  void _initDosenList() {
    // 1. Ambil dari response validasi QR awal jika sudah dikirimkan backend
    final rawDosen = widget.validationData['dosen_tersedia'] as List<dynamic>?;
    if (rawDosen != null && rawDosen.isNotEmpty) {
      _dosenList = rawDosen
          .map((d) {
            if (d is Map<String, dynamic>) {
              return d['nama']?.toString() ?? '';
            }
            return d.toString();
          })
          .where((nama) => nama.isNotEmpty)
          .toList();
    }

    // 2. Fetch data langsung dari server agar selalu sinkron dengan Web Admin
    if (_dosenList.isEmpty) {
      _fetchDosenList();
    }
  }

  Future<void> _fetchDosenList() async {
    setState(() => _isLoadingDosen = true);
    try {
      final res = await ApiService.get(ApiConstants.dosenList);
      if (res['success'] == true && mounted) {
        final list = res['data'] as List<dynamic>?;
        if (list != null && list.isNotEmpty) {
          setState(() {
            _dosenList = list
                .map((d) => d['nama']?.toString() ?? '')
                .where((n) => n.isNotEmpty)
                .toList();
            _matchPrefillDosen();
          });
        }
      }
    } catch (_) {
    } finally {
      if (mounted) {
        setState(() => _isLoadingDosen = false);
      }
    }
  }

  @override
  void dispose() {
    _keperluanController.dispose();
    super.dispose();
  }

  Future<void> _submitBorrowing() async {
    if (!_formKey.currentState!.validate()) return;

    final auth = Provider.of<AuthProvider>(context, listen: false);

    // Format string keperluan lengkap
    String keperluan = _keperluanController.text.trim();
    if (auth.isMahasiswa && _selectedDosenPengajar != null) {
      keperluan = '$keperluan (Dosen: $_selectedDosenPengajar)';
    }

    setState(() => _isSubmitting = true);

    try {
      final res = await ApiService.post(ApiConstants.submitBorrow, {
        'token_pinjam': widget.tokenPinjam,
        'latitude': widget.latitude,
        'longitude': widget.longitude,
        'ruangan_id': _selectedRuanganId,
        'infokus_id': _selectedInfokusId,
        'keperluan': keperluan,
      });

      if (res['success'] == true && mounted) {
        final trxData = res['data'] as Map<String, dynamic>;
        final trxId = trxData['transaksi_id'];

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
                Text('Peminjaman Berhasil!'),
              ],
            ),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Transaksi #TRX-$trxId telah terbit.\nSilakan ambil kunci fisik di meja admin Lobi Gedung TIK.',
                  style: const TextStyle(fontSize: 13, height: 1.4),
                ),
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: const Color(0xFFEEF2FF),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Text(
                    'Catatan: Harap kembalikan kunci tepat waktu dan scan QR Pengembalian sebelum menyerahkan kunci.',
                    style: TextStyle(fontSize: 11, color: Color(0xFF4338CA)),
                  ),
                ),
              ],
            ),
            actions: [
              ElevatedButton(
                onPressed: () {
                  Navigator.pop(ctx);
                  Navigator.pop(context); // Kembali ke dashboard
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF4F46E5),
                  foregroundColor: Colors.white,
                ),
                child: const Text('Ke Dashboard Utama'),
              ),
            ],
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        showDialog(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Row(
              children: [
                Icon(Icons.error_outline_rounded, color: Colors.red),
                SizedBox(width: 8),
                Text('Peminjaman Gagal'),
              ],
            ),
            content: Text(e.toString(), style: const TextStyle(fontSize: 13)),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(ctx),
                child: const Text('OK'),
              ),
            ],
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final ruanganList =
        (widget.validationData['ruangan_tersedia'] as List<dynamic>?) ?? [];
    final infokusList =
        (widget.validationData['infokus_tersedia'] as List<dynamic>?) ?? [];

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        title: const Text(
          'Formulir Peminjaman Kunci',
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.bold,
            color: Color(0xFF0F172A),
          ),
        ),
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: Color(0xFF0F172A)),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // 1. Banner Verifikasi Lokasi GPS & Role
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: const Color(0xFFECFDF5),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: const Color(0xFFA7F3D0)),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.gps_fixed_rounded,
                      color: Color(0xFF059669),
                      size: 20,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Lokasi GPS Terverifikasi di Lobi TIK',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.bold,
                              color: Color(0xFF065F46),
                            ),
                          ),
                          Text(
                            auth.isMahasiswa
                                ? 'Role Mahasiswa: Hanya diizinkan meminjam Ruang Teori.'
                                : 'Role Dosen: Dapat meminjam Ruang Teori & Laboratorium.',
                            style: const TextStyle(
                              fontSize: 11,
                              color: Color(0xFF047857),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              if (widget.prefillData != null) ...[
                const SizedBox(height: 10),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  decoration: BoxDecoration(
                    color: const Color(0xFFEEF2FF),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFC7D2FE)),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.event_available_rounded,
                        color: Color(0xFF4F46E5),
                        size: 18,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          'Form terisi otomatis dari jadwal: ${widget.prefillData!['mata_kuliah'] ?? '-'}',
                          style: const TextStyle(
                            fontSize: 11.5,
                            color: Color(0xFF3730A3),
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: 20),

              // 2. Dropdown Ruangan
              const Text(
                'Pilih Ruangan *',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF1E293B),
                ),
              ),
              const SizedBox(height: 6),
              DropdownButtonFormField<int>(
                key: ValueKey('ruang_${_selectedRuanganId ?? ''}'),
                initialValue: _selectedRuanganId,
                isExpanded: true,
                decoration: InputDecoration(
                  hintText: 'Pilih Ruangan Tersedia',
                  filled: true,
                  fillColor: Colors.white,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                  prefixIcon: const Icon(Icons.meeting_room_outlined),
                ),
                items: ruanganList.map<DropdownMenuItem<int>>((r) {
                  final id = r['id'] as int;
                  final kode = r['kode_ruangan'];
                  final nama = r['nama_ruangan'];
                  final kategori = r['kategori'];
                  return DropdownMenuItem<int>(
                    value: id,
                    child: Text(
                      '$kode - $nama ($kategori)',
                      style: const TextStyle(fontSize: 13),
                      overflow: TextOverflow.ellipsis,
                    ),
                  );
                }).toList(),
                onChanged: (val) {
                  setState(() => _selectedRuanganId = val);
                },
                validator: (val) =>
                    val == null ? 'Ruangan wajib dipilih' : null,
              ),
              const SizedBox(height: 16),

              // 3. Dropdown Dosen Pengajar (KHUSUS MAHASISWA)
              if (auth.isMahasiswa) ...[
                const Text(
                  'Dosen Pengajar / Penanggung Jawab *',
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.bold,
                    color: Color(0xFF1E293B),
                  ),
                ),
                const SizedBox(height: 6),
                DropdownButtonFormField<String>(
                  key: ValueKey('dosen_${_selectedDosenPengajar ?? ''}'),
                  initialValue: _dosenList.contains(_selectedDosenPengajar)
                      ? _selectedDosenPengajar
                      : null,
                  isExpanded: true,
                  decoration: InputDecoration(
                    hintText: _isLoadingDosen
                        ? 'Memuat daftar dosen...'
                        : (_dosenList.isEmpty
                            ? 'Belum ada dosen terdaftar'
                            : 'Pilih Dosen Pengajar'),
                    filled: true,
                    fillColor: Colors.white,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                    prefixIcon: const Icon(Icons.co_present_rounded),
                  ),
                  items: _dosenList.map<DropdownMenuItem<String>>((dosen) {
                    return DropdownMenuItem<String>(
                      value: dosen,
                      child: Text(
                        dosen,
                        style: const TextStyle(fontSize: 13),
                        overflow: TextOverflow.ellipsis,
                      ),
                    );
                  }).toList(),
                  onChanged: (val) {
                    setState(() => _selectedDosenPengajar = val);
                  },
                  validator: (val) => val == null
                      ? 'Dosen pengajar wajib dipilih untuk Mahasiswa'
                      : null,
                ),
                const SizedBox(height: 16),
              ],

              // 4. Dropdown Infokus (OPSIONAL)
              const Text(
                'Pinjam Infokus / Proyektor (Opsional)',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF1E293B),
                ),
              ),
              const SizedBox(height: 6),
              DropdownButtonFormField<int?>(
                initialValue: _selectedInfokusId,
                decoration: InputDecoration(
                  hintText: 'Pilih Infokus (Opsional)',
                  filled: true,
                  fillColor: Colors.white,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                  prefixIcon: const Icon(Icons.videocam_outlined),
                ),
                items: [
                  const DropdownMenuItem<int?>(
                    value: null,
                    child: Text(
                      'Tidak Meminjam Infokus',
                      style: TextStyle(fontSize: 13, color: Colors.grey),
                    ),
                  ),
                  ...infokusList.map<DropdownMenuItem<int?>>((inf) {
                    final id = inf['id'] as int;
                    final kode = inf['kode_infokus'];
                    final merk = inf['merk_model'];
                    return DropdownMenuItem<int?>(
                      value: id,
                      child: Text(
                        '$kode - $merk',
                        style: const TextStyle(fontSize: 13),
                      ),
                    );
                  }),
                ],
                onChanged: (val) {
                  setState(() => _selectedInfokusId = val);
                },
              ),
              const SizedBox(height: 16),

              // 5. Input Keperluan / Mata Kuliah
              const Text(
                'Keperluan Peminjaman / Mata Kuliah *',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF1E293B),
                ),
              ),
              const SizedBox(height: 6),
              TextFormField(
                controller: _keperluanController,
                maxLines: 3,
                decoration: InputDecoration(
                  hintText: 'Contoh: Perkuliahan Pemrograman Web, Diskusi Kelompok, dsb.',
                  filled: true,
                  fillColor: Colors.white,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                style: const TextStyle(fontSize: 13),
                validator: (val) {
                  if (val == null || val.trim().isEmpty) {
                    return 'Keperluan peminjaman wajib diisi';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 28),

              // 6. Tombol Ajukan Peminjaman
              ElevatedButton(
                onPressed: _isSubmitting ? null : _submitBorrowing,
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF4F46E5),
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                  elevation: 2,
                ),
                child: _isSubmitting
                    ? const Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          ),
                          SizedBox(width: 10),
                          Text('Memproses Alokasi Kunci...'),
                        ],
                      )
                    : const Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.check_circle_outline_rounded, size: 20),
                          SizedBox(width: 8),
                          Text(
                            'Ajukan Peminjaman Kunci Sekarang',
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ],
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
