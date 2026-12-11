import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:intl/intl.dart';

import '../../core/constants/api_constants.dart';
import '../../core/services/api_service.dart';
import '../auth/auth_provider.dart';
import '../auth/login_screen.dart';
import '../borrow/ajukan_jam_ganti_screen.dart';
import '../borrow/scan_qr_screen.dart';
import '../history/history_screen.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  static const List<String> _weekdays = [
    'Senin',
    'Selasa',
    'Rabu',
    'Kamis',
    'Jumat',
  ];

  Map<String, dynamic>? _activeBorrowing;
  bool _isLoading = true;
  String? _error;

  late String _selectedDay;
  bool _isWeekendToday = false;
  bool _isExtrasLoading = true;
  bool _isJadwalLoading = false;
  List<dynamic> _jadwalList = [];
  List<dynamic> _jamGantiList = [];
  List<dynamic> _piketList = [];
  List<dynamic> _ruanganLive = [];
  List<dynamic> _infokusLive = [];

  @override
  void initState() {
    super.initState();
    final today = _getTodayIndonesianName();
    if (_weekdays.contains(today)) {
      _selectedDay = today;
      _isWeekendToday = false;
    } else {
      _selectedDay = 'Senin';
      _isWeekendToday = true;
    }
    _refreshAllDashboardData();
  }

  Future<void> _refreshAllDashboardData() async {
    await Future.wait([
      _fetchActiveBorrowing(),
      _fetchDashboardExtras(),
    ]);
  }

  Future<void> _fetchActiveBorrowing() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final res = await ApiService.get(ApiConstants.activeBorrowing);
      if (res['success'] == true && mounted) {
        final list = res['data'] as List<dynamic>;
        setState(() {
          _activeBorrowing = list.isNotEmpty
              ? (list.first as Map<String, dynamic>)
              : null;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString();
          _isLoading = false;
        });
      }
    }
  }

  Future<void> _fetchDashboardExtras() async {
    setState(() => _isExtrasLoading = true);
    await Future.wait([
      _fetchJadwalForDay(_selectedDay, showLoader: false),
      _fetchJamGanti(),
      _fetchPiketData(),
      _fetchLiveInventory(),
    ]);
    if (mounted) {
      setState(() => _isExtrasLoading = false);
    }
  }

  Future<void> _fetchJamGanti() async {
    try {
      final res = await ApiService.get(ApiConstants.jamGantiList);
      if (res['success'] == true && mounted) {
        setState(() {
          _jamGantiList = (res['data'] as List<dynamic>?) ?? [];
        });
      }
    } catch (_) {}
  }

  Future<void> _fetchJadwalForDay(String day, {bool showLoader = true}) async {
    if (showLoader && mounted) {
      setState(() => _isJadwalLoading = true);
    }
    try {
      final url =
          '${ApiConstants.jadwalList}?hari=${Uri.encodeComponent(day)}';
      final res = await ApiService.get(url);
      if (res['success'] == true && mounted) {
        setState(() {
          _jadwalList = (res['data'] as List<dynamic>?) ?? [];
        });
      }
    } catch (_) {
    } finally {
      if (showLoader && mounted) {
        setState(() => _isJadwalLoading = false);
      }
    }
  }

  Future<void> _fetchPiketData() async {
    try {
      final auth = Provider.of<AuthProvider>(context, listen: false);
      final targetHari = _isWeekendToday ? _selectedDay : _getTodayIndonesianName();
      final queryParams = <String>['hari=${Uri.encodeComponent(targetHari)}'];

      if (auth.isMahasiswa &&
          auth.kelas != null &&
          auth.kelas!.trim().isNotEmpty) {
        queryParams.add('kelas=${Uri.encodeComponent(auth.kelas!.trim())}');
      }

      final url = '${ApiConstants.piketHariIni}?${queryParams.join('&')}';
      final res = await ApiService.get(url);
      if (res['success'] == true && mounted) {
        setState(() {
          _piketList = (res['data'] as List<dynamic>?) ?? [];
        });
      }
    } catch (_) {}
  }

  Future<void> _fetchLiveInventory() async {
    try {
      final responses = await Future.wait([
        ApiService.get(ApiConstants.ruanganList),
        ApiService.get(ApiConstants.infokusList),
      ]);
      if (!mounted) return;
      setState(() {
        if (responses[0]['success'] == true) {
          _ruanganLive = (responses[0]['data'] as List<dynamic>?) ?? [];
        }
        if (responses[1]['success'] == true) {
          _infokusLive = (responses[1]['data'] as List<dynamic>?) ?? [];
        }
      });
    } catch (_) {}
  }

  void _handleLogout() {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Konfirmasi Logout'),
        content: const Text('Apakah Anda yakin ingin keluar dari akun ini?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.red,
              foregroundColor: Colors.white,
            ),
            onPressed: () async {
              Navigator.pop(ctx);
              final auth = Provider.of<AuthProvider>(context, listen: false);
              await auth.logout();
              if (mounted) {
                Navigator.of(context).pushReplacement(
                  MaterialPageRoute(builder: (_) => const LoginScreen()),
                );
              }
            },
            child: const Text('Keluar'),
          ),
        ],
      ),
    );
  }

  String _formatDateTime(String? isoString) {
    if (isoString == null) return '-';
    try {
      final dt = DateTime.parse(isoString).toLocal();
      return DateFormat('dd MMM yyyy, HH:mm', 'id_ID').format(dt);
    } catch (_) {
      return isoString;
    }
  }

  String _getTodayIndonesianName() {
    // Gunakan waktu WIB (UTC+7) agar akurat di device maupun emulator
    final wibNow = DateTime.now().toUtc().add(const Duration(hours: 7));
    const days = {
      1: 'Senin',
      2: 'Selasa',
      3: 'Rabu',
      4: 'Kamis',
      5: 'Jumat',
      6: 'Sabtu',
      7: 'Minggu',
    };
    return days[wibNow.weekday] ?? 'Senin';
  }

  void _showSnack(String message, Color color) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), backgroundColor: color),
    );
  }

  String _getTodayWibDateStr() {
    final wibNow = DateTime.now().toUtc().add(const Duration(hours: 7));
    final y = wibNow.year.toString().padLeft(4, '0');
    final m = wibNow.month.toString().padLeft(2, '0');
    final d = wibNow.day.toString().padLeft(2, '0');
    return '$y-$m-$d';
  }

  String _formatReadableYmd(String? ymd) {
    if (ymd == null || ymd.isEmpty) return '-';
    try {
      final dt = DateTime.parse(ymd);
      return DateFormat('EEE, dd MMM yyyy', 'id_ID').format(dt);
    } catch (_) {
      return ymd;
    }
  }

  Future<void> _handleCancelJamGanti(Map<String, dynamic> g) async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Batalkan Jam Ganti?'),
        content: Text(
          'Yakin ingin membatalkan jadwal pengganti "${g['mata_kuliah']}" (${g['kelas']}) di ${g['kode_ruangan']}?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Tidak'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFFEF4444),
              foregroundColor: Colors.white,
            ),
            child: const Text('Ya, Batalkan'),
          ),
        ],
      ),
    );

    if (confirm != true) return;

    try {
      final res = await ApiService.put(
        ApiConstants.jamGantiCancel(g['id'] as int),
      );
      if (res['success'] == true) {
        _showSnack(
          res['message']?.toString() ?? 'Jam ganti berhasil dibatalkan.',
          const Color(0xFF059669),
        );
        await _refreshAllDashboardData();
      }
    } catch (e) {
      _showSnack(e.toString(), const Color(0xFFEF4444));
    }
  }

  void _handleBorrowFromJamGanti(
    Map<String, dynamic> g,
    AuthProvider auth,
  ) {
    if (_activeBorrowing != null) {
      _showSnack(
        'Anda masih memiliki peminjaman aktif (#TRX-${_activeBorrowing!['id']}). Selesaikan terlebih dahulu sebelum meminjam kembali.',
        Colors.amber.shade900,
      );
      return;
    }

    final todayWib = _getTodayWibDateStr();
    final tgl = (g['tanggal'] ?? '').toString();
    if (tgl != todayWib) {
      _showSnack(
        'Jam ganti ini dijadwalkan untuk tanggal ${_formatReadableYmd(tgl)}, bukan hari ini.',
        Colors.amber.shade900,
      );
      return;
    }

    final roomStatus = (g['ruangan_status'] ?? 'Tersedia').toString();
    if (roomStatus != 'Tersedia') {
      _showSnack(
        'Ruangan ${g['kode_ruangan']} sedang berstatus "$roomStatus" dan belum dapat dipinjam.',
        Colors.amber.shade900,
      );
      return;
    }

    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => ScanQrScreen(
          mode: QrScanMode.pinjam,
          prefillData: {
            'ruangan_id': g['ruangan_id'],
            'dosen_nama': auth.nama,
            'mata_kuliah': 'Jam Ganti: ${g['mata_kuliah']}',
          },
        ),
      ),
    ).then((_) => _refreshAllDashboardData());
  }

  void _handleBorrowFromJadwal(
    Map<String, dynamic> jadwal,
    AuthProvider auth,
  ) {
    // 1. Cek apakah user masih memiliki peminjaman aktif
    if (_activeBorrowing != null) {
      _showSnack(
        'Anda masih memiliki peminjaman aktif (#TRX-${_activeBorrowing!['id']}). Selesaikan terlebih dahulu sebelum meminjam kembali.',
        Colors.amber.shade900,
      );
      return;
    }

    // 2. Cek ketersediaan ruangan saat ini
    final roomStatus = (jadwal['ruangan_status'] ?? 'Tersedia').toString();
    if (roomStatus != 'Tersedia') {
      _showSnack(
        'Ruangan ${jadwal['kode_ruangan']} sedang berstatus "$roomStatus" dan tidak dapat dipinjam.',
        Colors.amber.shade900,
      );
      return;
    }

    // 3. Validasi jadwal piket mahasiswa
    if (auth.isMahasiswa) {
      if (auth.hariPiket == null || auth.hariPiket!.isEmpty) {
        _showSnack(
          'Akses ditolak: Anda belum memiliki jadwal piket terdaftar.',
          const Color(0xFFEF4444),
        );
        return;
      }
      final isAllDays =
          auth.hariPiket!.toLowerCase() == 'semua hari' ||
          auth.identifier == 'tester';
      final today = _getTodayIndonesianName();
      if (!isAllDays && auth.hariPiket!.toLowerCase() != today.toLowerCase()) {
        _showSnack(
          'Akses ditolak: Jadwal piket Anda hari ${auth.hariPiket}, bukan hari ini ($today).',
          const Color(0xFFEF4444),
        );
        return;
      }
    }

    // 4. Validasi kategori ruangan berdasarkan role (Lab hanya untuk Dosen)
    final kategori = (jadwal['ruangan_kategori'] ?? '').toString();
    if (auth.isMahasiswa && kategori.toLowerCase() == 'lab') {
      _showSnack(
        'Akses ditolak: ${jadwal['kode_ruangan']} adalah Ruang Lab. Mahasiswa hanya diizinkan meminjam Ruang Teori (Ruang Lab wajib diambil oleh Dosen).',
        const Color(0xFFEF4444),
      );
      return;
    }

    // 5. Lolos semua pre-validasi -> arahkan ke Scan QR Peminjaman + GPS membawa prefillData jadwal
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => ScanQrScreen(
          mode: QrScanMode.pinjam,
          prefillData: {
            'ruangan_id': jadwal['ruangan_id'],
            'dosen_nama': jadwal['dosen_nama'],
            'mata_kuliah': jadwal['mata_kuliah'],
          },
        ),
      ),
    ).then((_) => _refreshAllDashboardData());
  }

  void _showLiveInventorySheet(String initialType) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) {
        String selectedType = initialType; // 'Teori', 'Lab', 'Infokus'
        return StatefulBuilder(
          builder: (context, setModalState) {
            final List<dynamic> items;
            if (selectedType == 'Infokus') {
              items = _infokusLive;
            } else {
              items = _ruanganLive
                  .where((r) => r['kategori'] == selectedType)
                  .toList();
            }

            return DraggableScrollableSheet(
              initialChildSize: 0.65,
              minChildSize: 0.4,
              maxChildSize: 0.88,
              expand: false,
              builder: (_, scrollCtrl) => Padding(
                padding: const EdgeInsets.fromLTRB(20, 14, 20, 20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Center(
                      child: Container(
                        width: 42,
                        height: 4,
                        decoration: BoxDecoration(
                          color: Colors.grey.shade300,
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),
                    const Text(
                      'Ketersediaan Inventaris Live',
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: ['Teori', 'Lab', 'Infokus'].map((tab) {
                        final active = selectedType == tab;
                        return Expanded(
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 3),
                            child: ChoiceChip(
                              label: Center(
                                child: Text(
                                  tab == 'Infokus' ? 'Infokus' : 'R. $tab',
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                    color: active
                                        ? Colors.white
                                        : const Color(0xFF475569),
                                  ),
                                ),
                              ),
                              selected: active,
                              selectedColor: const Color(0xFF4F46E5),
                              backgroundColor: const Color(0xFFF1F5F9),
                              showCheckmark: false,
                              onSelected: (_) =>
                                  setModalState(() => selectedType = tab),
                            ),
                          ),
                        );
                      }).toList(),
                    ),
                    const SizedBox(height: 12),
                    Expanded(
                      child: items.isEmpty
                          ? const Center(
                              child: Text(
                                'Data inventaris belum tersedia.',
                                style: TextStyle(color: Colors.grey),
                              ),
                            )
                          : ListView.separated(
                              controller: scrollCtrl,
                              itemCount: items.length,
                              separatorBuilder: (_, _) =>
                                  const SizedBox(height: 8),
                              itemBuilder: (_, idx) {
                                final item = items[idx] as Map<String, dynamic>;
                                final status =
                                    (item['status'] ?? 'Tersedia').toString();
                                final isAvail = status == 'Tersedia';
                                final isBorrowed = status == 'Dipinjam';
                                final statusColor = isAvail
                                    ? const Color(0xFF059669)
                                    : (isBorrowed
                                        ? const Color(0xFFD97706)
                                        : const Color(0xFFE11D48));
                                final bgStatus = isAvail
                                    ? const Color(0xFFECFDF5)
                                    : (isBorrowed
                                        ? const Color(0xFFFEF3C7)
                                        : const Color(0xFFFFF1F2));

                                final titleText = selectedType == 'Infokus'
                                    ? '${item['kode_infokus']}'
                                    : '${item['kode_ruangan']}';
                                final subText = selectedType == 'Infokus'
                                    ? '${item['merk_model']}'
                                    : '${item['nama_ruangan']}';

                                return Container(
                                  padding: const EdgeInsets.all(12),
                                  decoration: BoxDecoration(
                                    color: Colors.white,
                                    borderRadius: BorderRadius.circular(14),
                                    border: Border.all(
                                      color: const Color(0xFFE2E8F0),
                                    ),
                                  ),
                                  child: Row(
                                    children: [
                                      Icon(
                                        selectedType == 'Infokus'
                                            ? Icons.videocam_outlined
                                            : Icons.meeting_room_outlined,
                                        color: const Color(0xFF4F46E5),
                                        size: 20,
                                      ),
                                      const SizedBox(width: 12),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              titleText,
                                              style: const TextStyle(
                                                fontSize: 13,
                                                fontWeight: FontWeight.bold,
                                                color: Color(0xFF0F172A),
                                              ),
                                            ),
                                            Text(
                                              subText,
                                              style: const TextStyle(
                                                fontSize: 11,
                                                color: Color(0xFF64748B),
                                              ),
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                          ],
                                        ),
                                      ),
                                      Container(
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 10,
                                          vertical: 4,
                                        ),
                                        decoration: BoxDecoration(
                                          color: bgStatus,
                                          borderRadius:
                                              BorderRadius.circular(8),
                                        ),
                                        child: Text(
                                          status,
                                          style: TextStyle(
                                            fontSize: 11,
                                            fontWeight: FontWeight.bold,
                                            color: statusColor,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                );
                              },
                            ),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  Widget _buildLiveAvailabilitySection() {
    final teoriRooms =
        _ruanganLive.where((r) => r['kategori'] == 'Teori').toList();
    final labRooms = _ruanganLive.where((r) => r['kategori'] == 'Lab').toList();

    final teoriReady =
        teoriRooms.where((r) => r['status'] == 'Tersedia').length;
    final labReady = labRooms.where((r) => r['status'] == 'Tersedia').length;
    final infokusReady =
        _infokusLive.where((i) => i['status'] == 'Tersedia').length;

    Widget buildStatCard({
      required String label,
      required int ready,
      required int total,
      required IconData icon,
      required Color color,
      required VoidCallback onTap,
    }) {
      return Expanded(
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(16),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFE2E8F0)),
              boxShadow: [
                BoxShadow(
                  color: Colors.blueGrey.withValues(alpha: 0.04),
                  blurRadius: 8,
                  offset: const Offset(0, 3),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Icon(icon, size: 17, color: color),
                    const Icon(
                      Icons.open_in_new_rounded,
                      size: 12,
                      color: Color(0xFF94A3B8),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  _isExtrasLoading ? '...' : '$ready/$total',
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: Color(0xFF0F172A),
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  label,
                  style: const TextStyle(
                    fontSize: 10.5,
                    color: Color(0xFF64748B),
                    fontWeight: FontWeight.w500,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Text(
              'Ketersediaan Ruangan & Infokus Live',
              style: TextStyle(
                fontSize: 14.5,
                fontWeight: FontWeight.bold,
                color: Color(0xFF0F172A),
              ),
            ),
            Text(
              'Ketuk untuk detail',
              style: TextStyle(
                fontSize: 11,
                color: Colors.indigo.shade400,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            buildStatCard(
              label: 'R. Teori Siap',
              ready: teoriReady,
              total: teoriRooms.length,
              icon: Icons.meeting_room_outlined,
              color: const Color(0xFF059669),
              onTap: () => _showLiveInventorySheet('Teori'),
            ),
            const SizedBox(width: 8),
            buildStatCard(
              label: 'R. Lab Siap',
              ready: labReady,
              total: labRooms.length,
              icon: Icons.computer_rounded,
              color: const Color(0xFF7C3AED),
              onTap: () => _showLiveInventorySheet('Lab'),
            ),
            const SizedBox(width: 8),
            buildStatCard(
              label: 'Infokus Siap',
              ready: infokusReady,
              total: _infokusLive.length,
              icon: Icons.videocam_outlined,
              color: const Color(0xFF2563EB),
              onTap: () => _showLiveInventorySheet('Infokus'),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildPiketTodaySection(AuthProvider auth) {
    final today = _getTodayIndonesianName();
    final labelHari = _isWeekendToday ? _selectedDay : today;

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(
                        color: const Color(0xFFFEF3C7),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: const Icon(
                        Icons.groups_rounded,
                        size: 16,
                        color: Color(0xFFD97706),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _isWeekendToday
                            ? 'Piket Hari $labelHari (Akhir Pekan)'
                            : 'Mahasiswa Piket Hari Ini ($labelHari)',
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          color: Color(0xFF0F172A),
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
              ),
              if (auth.kelas != null && auth.kelas!.isNotEmpty) ...[
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 3,
                  ),
                  decoration: BoxDecoration(
                    color: const Color(0xFFEEF2FF),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    auth.kelas!,
                    style: const TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFF4F46E5),
                    ),
                  ),
                ),
              ],
            ],
          ),
          const SizedBox(height: 10),
          if (_isExtrasLoading)
            const Text(
              'Memuat daftar mahasiswa piket...',
              style: TextStyle(fontSize: 11.5, color: Color(0xFF94A3B8)),
            )
          else if (_piketList.isEmpty)
            const Text(
              'Tidak ada daftar piket mahasiswa untuk hari ini.',
              style: TextStyle(fontSize: 11.5, color: Color(0xFF94A3B8)),
            )
          else
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: _piketList.map((m) {
                final mMap = m as Map<String, dynamic>;
                final isMe = mMap['identifier'] == auth.identifier;
                return Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 5,
                  ),
                  decoration: BoxDecoration(
                    color: isMe
                        ? const Color(0xFF4F46E5)
                        : const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(
                      color: isMe
                          ? const Color(0xFF4F46E5)
                          : const Color(0xFFE2E8F0),
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        isMe ? Icons.star_rounded : Icons.person_outline_rounded,
                        size: 13,
                        color: isMe ? Colors.white : const Color(0xFF64748B),
                      ),
                      const SizedBox(width: 4),
                      Text(
                        '${mMap['nama'] ?? '-'}${isMe ? ' (Anda)' : ''}',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: isMe ? FontWeight.bold : FontWeight.w500,
                          color: isMe ? Colors.white : const Color(0xFF334155),
                        ),
                      ),
                    ],
                  ),
                );
              }).toList(),
            ),
        ],
      ),
    );
  }

  Widget _buildJamGantiSection(AuthProvider auth) {
    if (auth.isMahasiswa && _jamGantiList.isEmpty) {
      return const SizedBox.shrink();
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    auth.isDosen
                        ? 'Pengajuan Jam Ganti'
                        : 'Info Jam Ganti Hari Ini',
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFF0F172A),
                    ),
                  ),
                  Text(
                    auth.isDosen
                        ? 'Kelola kelas pengganti di luar jadwal reguler'
                        : 'Pengumuman kelas pengganti kelas ${auth.kelas ?? ''}',
                    style: const TextStyle(
                      fontSize: 11,
                      color: Color(0xFF64748B),
                    ),
                  ),
                ],
              ),
            ),
            if (auth.isDosen)
              ElevatedButton.icon(
                onPressed: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => const AjukanJamGantiScreen(),
                    ),
                  ).then((result) {
                    if (result == true) {
                      _refreshAllDashboardData();
                    }
                  });
                },
                icon: const Icon(Icons.add_rounded, size: 16),
                label: const Text(
                  'Ajukan Jam Ganti',
                  style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.bold),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF4F46E5),
                  foregroundColor: Colors.white,
                  elevation: 0,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 8,
                  ),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 10),

        if (_jamGantiList.isEmpty)
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFE2E8F0)),
            ),
            child: const Row(
              children: [
                Icon(
                  Icons.event_note_outlined,
                  color: Color(0xFF94A3B8),
                  size: 20,
                ),
                SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'Belum ada pengajuan jam ganti aktif. Klik "+ Ajukan Jam Ganti" jika ingin menjadwalkan kelas pengganti.',
                    style: TextStyle(fontSize: 11.5, color: Color(0xFF64748B)),
                  ),
                ),
              ],
            ),
          )
        else
          ListView.separated(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: _jamGantiList.length,
            separatorBuilder: (_, _) => const SizedBox(height: 10),
            itemBuilder: (_, idx) {
              final g = _jamGantiList[idx] as Map<String, dynamic>;
              final roomStatus = (g['ruangan_status'] ?? 'Tersedia').toString();
              final isAvailable = roomStatus == 'Tersedia';

              return Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(
                    color: const Color(0xFFFCD34D),
                    width: 1.2,
                  ),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.amber.withValues(alpha: 0.06),
                      blurRadius: 10,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 8,
                                vertical: 3,
                              ),
                              decoration: BoxDecoration(
                                color: const Color(0xFFFEF3C7),
                                borderRadius: BorderRadius.circular(6),
                                border: Border.all(
                                  color: const Color(0xFFFDE68A),
                                ),
                              ),
                              child: const Text(
                                'JAM GANTI',
                                style: TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.bold,
                                  color: Color(0xFFB45309),
                                ),
                              ),
                            ),
                            const SizedBox(width: 6),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 8,
                                vertical: 3,
                              ),
                              decoration: BoxDecoration(
                                color: const Color(0xFFEEF2FF),
                                borderRadius: BorderRadius.circular(6),
                              ),
                              child: Text(
                                '${g['kelas']}',
                                style: const TextStyle(
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.bold,
                                  color: Color(0xFF4F46E5),
                                ),
                              ),
                            ),
                          ],
                        ),
                        Text(
                          _formatReadableYmd(g['tanggal']?.toString()),
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF475569),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Text(
                      g['mata_kuliah'] ?? '-',
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        const Icon(
                          Icons.schedule_rounded,
                          size: 14,
                          color: Color(0xFF4F46E5),
                        ),
                        const SizedBox(width: 6),
                        Text(
                          '${g['jam_mulai']} - ${g['jam_selesai']}',
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF334155),
                          ),
                        ),
                        const SizedBox(width: 12),
                        const Icon(
                          Icons.meeting_room_outlined,
                          size: 14,
                          color: Color(0xFF059669),
                        ),
                        const SizedBox(width: 4),
                        Expanded(
                          child: Text(
                            '${g['kode_ruangan']} (${g['ruangan_kategori']}) • $roomStatus',
                            style: const TextStyle(
                              fontSize: 12,
                              color: Color(0xFF334155),
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),
                    if (g['keterangan'] != null &&
                        g['keterangan'].toString().trim().isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(
                        'Catatan: ${g['keterangan']}',
                        style: const TextStyle(
                          fontSize: 11,
                          color: Color(0xFF64748B),
                          fontStyle: FontStyle.italic,
                        ),
                      ),
                    ],
                    const SizedBox(height: 12),

                    if (auth.isDosen)
                      Row(
                        children: [
                          OutlinedButton.icon(
                            onPressed: () => _handleCancelJamGanti(g),
                            icon: const Icon(Icons.close_rounded, size: 15),
                            label: const Text(
                              'Batalkan',
                              style: TextStyle(fontSize: 12),
                            ),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: const Color(0xFFEF4444),
                              side: const BorderSide(color: Color(0xFFFCA5A5)),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 9,
                              ),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(10),
                              ),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: ElevatedButton.icon(
                              onPressed: () =>
                                  _handleBorrowFromJamGanti(g, auth),
                              icon: const Icon(Icons.key_rounded, size: 16),
                              label: const Text(
                                'Ambil Kunci',
                                style: TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: isAvailable
                                    ? const Color(0xFF4F46E5)
                                    : const Color(0xFFF1F5F9),
                                foregroundColor: isAvailable
                                    ? Colors.white
                                    : const Color(0xFF64748B),
                                elevation: 0,
                                padding:
                                    const EdgeInsets.symmetric(vertical: 9),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(10),
                                ),
                              ),
                            ),
                          ),
                        ],
                      )
                    else
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 8,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF8FAFC),
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: const Color(0xFFE2E8F0)),
                        ),
                        child: Row(
                          children: [
                            const Icon(
                              Icons.co_present_rounded,
                              size: 15,
                              color: Color(0xFF4F46E5),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                '${g['dosen_nama']} • Kunci diambil oleh Dosen Pengajar',
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                  color: Color(0xFF334155),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              );
            },
          ),
      ],
    );
  }

  Widget _buildJadwalKelasSection(AuthProvider auth) {
    final today = _getTodayIndonesianName();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    auth.isDosen
                        ? 'Jadwal Mengajar Hari Ini'
                        : 'Jadwal Kelas Hari Ini',
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFF0F172A),
                    ),
                  ),
                  Text(
                    auth.isDosen
                        ? 'Menampilkan khusus jadwal mengajar Anda'
                        : 'Kelas ${auth.kelas ?? 'Semua Kelas'} • Semester ${auth.semester ?? '-'}',
                    style: const TextStyle(
                      fontSize: 11,
                      color: Color(0xFF64748B),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
        if (_isWeekendToday) ...[
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(
              color: const Color(0xFFF1F5F9),
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: const Color(0xFFE2E8F0)),
            ),
            child: Row(
              children: [
                const Icon(
                  Icons.weekend_outlined,
                  size: 15,
                  color: Color(0xFF475569),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Hari ini ($today) akhir pekan. Pilih tab Senin–Jumat di bawah untuk melihat jadwal kelas:',
                    style: const TextStyle(
                      fontSize: 11,
                      color: Color(0xFF475569),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: 10),

        // Tabs Senin - Jumat
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: _weekdays.map((day) {
              final isSelected = _selectedDay == day;
              final isActualToday =
                  today.toLowerCase() == day.toLowerCase();
              return Padding(
                padding: const EdgeInsets.only(right: 8),
                child: ChoiceChip(
                  label: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        day,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: isSelected
                              ? Colors.white
                              : const Color(0xFF475569),
                        ),
                      ),
                      if (isActualToday) ...[
                        const SizedBox(width: 4),
                        Container(
                          width: 6,
                          height: 6,
                          decoration: BoxDecoration(
                            color: isSelected
                                ? Colors.amberAccent
                                : const Color(0xFF10B981),
                            shape: BoxShape.circle,
                          ),
                        ),
                      ],
                    ],
                  ),
                  selected: isSelected,
                  selectedColor: const Color(0xFF4F46E5),
                  backgroundColor: Colors.white,
                  showCheckmark: false,
                  side: BorderSide(
                    color: isSelected
                        ? const Color(0xFF4F46E5)
                        : const Color(0xFFE2E8F0),
                  ),
                  onSelected: (_) {
                    if (_selectedDay == day) return;
                    setState(() => _selectedDay = day);
                    _fetchJadwalForDay(day);
                    if (_isWeekendToday) {
                      _fetchPiketData();
                    }
                  },
                ),
              );
            }).toList(),
          ),
        ),
        const SizedBox(height: 12),

        // List Jadwal Cards
        if (_isExtrasLoading || _isJadwalLoading)
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: const Color(0xFFE2E8F0)),
            ),
            child: const Center(
              child: SizedBox(
                width: 24,
                height: 24,
                child: CircularProgressIndicator(strokeWidth: 2.5),
              ),
            ),
          )
        else if (_jadwalList.isEmpty)
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: const Color(0xFFE2E8F0)),
            ),
            child: Center(
              child: Text(
                'Tidak ada jadwal perkuliahan pada hari $_selectedDay.',
                style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
              ),
            ),
          )
        else
          ListView.separated(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: _jadwalList.length,
            separatorBuilder: (_, _) => const SizedBox(height: 10),
            itemBuilder: (_, idx) {
              final j = _jadwalList[idx] as Map<String, dynamic>;
              final roomStatus = (j['ruangan_status'] ?? 'Tersedia').toString();
              final kategori = (j['ruangan_kategori'] ?? 'Teori').toString();
              final isAvailable = roomStatus == 'Tersedia';
              final isLab = kategori.toLowerCase() == 'lab';

              final statusColor = isAvailable
                  ? const Color(0xFF059669)
                  : (roomStatus == 'Dipinjam'
                      ? const Color(0xFFD97706)
                      : const Color(0xFFE11D48));
              final statusBg = isAvailable
                  ? const Color(0xFFECFDF5)
                  : (roomStatus == 'Dipinjam'
                      ? const Color(0xFFFEF3C7)
                      : const Color(0xFFFFF1F2));

              return Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.blueGrey.withValues(alpha: 0.04),
                      blurRadius: 10,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Top Badges: Jam + Kelas + Status Ketersediaan Ruangan
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 9,
                                vertical: 4,
                              ),
                              decoration: BoxDecoration(
                                color: const Color(0xFFEEF2FF),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(
                                    Icons.schedule_rounded,
                                    size: 13,
                                    color: Color(0xFF4F46E5),
                                  ),
                                  const SizedBox(width: 4),
                                  Text(
                                    '${j['jam_mulai']} - ${j['jam_selesai']}',
                                    style: const TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.bold,
                                      color: Color(0xFF4F46E5),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 6),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 8,
                                vertical: 4,
                              ),
                              decoration: BoxDecoration(
                                color: const Color(0xFFF1F5F9),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Text(
                                '${j['kelas']}',
                                style: const TextStyle(
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.bold,
                                  color: Color(0xFF334155),
                                ),
                              ),
                            ),
                          ],
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 9,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: statusBg,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            roomStatus,
                            style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.bold,
                              color: statusColor,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),

                    // Nama Mata Kuliah
                    Text(
                      j['mata_kuliah'] ?? '-',
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                        color: Color(0xFF0F172A),
                      ),
                    ),
                    const SizedBox(height: 8),

                    // Ruangan & Kategori
                    Row(
                      children: [
                        Icon(
                          isLab
                              ? Icons.computer_rounded
                              : Icons.meeting_room_outlined,
                          size: 15,
                          color: isLab
                              ? const Color(0xFF7C3AED)
                              : const Color(0xFF4F46E5),
                        ),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            '${j['kode_ruangan']} • ${j['nama_ruangan']} ($kategori)',
                            style: const TextStyle(
                              fontSize: 12,
                              color: Color(0xFF334155),
                              fontWeight: FontWeight.w500,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),

                    // Dosen Pengajar
                    Row(
                      children: [
                        const Icon(
                          Icons.co_present_rounded,
                          size: 15,
                          color: Color(0xFF059669),
                        ),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            j['dosen_nama'] ?? '-',
                            style: const TextStyle(
                              fontSize: 12,
                              color: Color(0xFF475569),
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),

                    // Tombol Ambil Kunci
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        onPressed: () => _handleBorrowFromJadwal(j, auth),
                        icon: const Icon(Icons.key_rounded, size: 16),
                        label: Text(
                          auth.isMahasiswa && isLab
                              ? 'Ambil Kunci (Khusus Dosen)'
                              : 'Ambil Kunci',
                          style: const TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: isAvailable && !(auth.isMahasiswa && isLab)
                              ? const Color(0xFF4F46E5)
                              : const Color(0xFFF1F5F9),
                          foregroundColor: isAvailable && !(auth.isMahasiswa && isLab)
                              ? Colors.white
                              : const Color(0xFF64748B),
                          elevation: 0,
                          padding: const EdgeInsets.symmetric(vertical: 10),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(
                color: const Color(0xFFEEF2FF),
                borderRadius: BorderRadius.circular(10),
              ),
              child: const Icon(
                Icons.key_rounded,
                color: Color(0xFF4F46E5),
                size: 20,
              ),
            ),
            const SizedBox(width: 10),
            const Text(
              'KEYTIK',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.bold,
                color: Color(0xFF0F172A),
                letterSpacing: -0.3,
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.history_rounded, color: Color(0xFF334155)),
            tooltip: 'Riwayat Peminjaman',
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const HistoryScreen()),
              );
            },
          ),
          IconButton(
            icon: const Icon(Icons.logout_rounded, color: Color(0xFFEF4444)),
            tooltip: 'Logout',
            onPressed: _handleLogout,
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _refreshAllDashboardData,
        color: const Color(0xFF4F46E5),
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // ==========================================
              // CARD PROFIL PENGGUNA (ROLE & TINGKAT)
              // ==========================================
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [Color(0xFF312E81), Color(0xFF4338CA)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.circular(22),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF312E81).withValues(alpha: 0.25),
                      blurRadius: 16,
                      offset: const Offset(0, 8),
                    ),
                  ],
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        CircleAvatar(
                          radius: 26,
                          backgroundColor: Colors.white.withValues(alpha: 0.2),
                          child: Icon(
                            auth.isDosen
                                ? Icons.co_present_rounded
                                : Icons.school_rounded,
                            color: Colors.white,
                            size: 28,
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                auth.nama,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 16,
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                              const SizedBox(height: 3),
                              Text(
                                '${auth.identifier} • ${auth.prodi ?? 'Teknologi Informasi'}',
                                style: TextStyle(
                                  color: Colors.white.withValues(alpha: 0.8),
                                  fontSize: 12,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    const Divider(color: Colors.white24, height: 1),
                    const SizedBox(height: 12),

                    // Badges Role, Tingkat, Kelas & Hari Piket
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        // Role Badge
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: auth.isDosen
                                ? const Color(0xFF10B981)
                                : const Color(0xFF6366F1),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            auth.role.toUpperCase(),
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              letterSpacing: 0.5,
                            ),
                          ),
                        ),

                        // Tingkat & Semester Badge (Khusus Mahasiswa)
                        if (auth.isMahasiswa && auth.tingkat != null)
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.15),
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: Colors.white30),
                            ),
                            child: Text(
                              '${auth.tingkat} (Smt ${auth.semester ?? '-'})',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),

                        // Kelas Badge (Khusus Mahasiswa jika ada)
                        if (auth.isMahasiswa && auth.kelas != null && auth.kelas!.isNotEmpty)
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.15),
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: Colors.white30),
                            ),
                            child: Text(
                              'Kelas ${auth.kelas}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),

                        // Jadwal Piket Badge (Khusus Mahasiswa)
                        if (auth.isMahasiswa)
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: const Color(0xFFF59E0B),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.event_note_rounded, size: 12, color: Colors.white),
                                const SizedBox(width: 4),
                                Text(
                                  'Jadwal Piket: ${auth.hariPiket ?? '-'}',
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 11,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ],
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
              ),

              // Banner Peringatan Hari Piket Mahasiswa
              if (auth.isMahasiswa) ...[
                const SizedBox(height: 12),
                Builder(
                  builder: (context) {
                    final today = _getTodayIndonesianName();
                    final isAllDays = auth.hariPiket != null && (
                      auth.hariPiket!.toLowerCase() == 'semua hari' ||
                      auth.identifier == 'tester'
                    );
                    final isPiketToday = isAllDays || (auth.hariPiket != null &&
                        auth.hariPiket!.toLowerCase() == today.toLowerCase());

                    if (isPiketToday) {
                      final message = isAllDays
                          ? 'Akun Penguji Aktif: Anda memiliki izin meminjam kunci & infokus di semua hari (termasuk akhir pekan).'
                          : 'Hari ini ($today) adalah jadwal piket Anda. Anda memiliki izin meminjam kunci & infokus.';
                      return Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                        decoration: BoxDecoration(
                          color: const Color(0xFFECFDF5),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: const Color(0xFFA7F3D0)),
                        ),
                        child: Row(
                          children: [
                            const Icon(Icons.check_circle_rounded, color: Color(0xFF059669), size: 18),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Text(
                                message,
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  color: Color(0xFF065F46),
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                            ),
                          ],
                        ),
                      );
                    } else {
                      return Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFFFBEB),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: const Color(0xFFFDE68A)),
                        ),
                        child: Row(
                          children: [
                            const Icon(Icons.info_outline_rounded, color: Color(0xFFD97706), size: 18),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Text(
                                'Hari ini $today. Jadwal piket Anda hari ${auth.hariPiket ?? '-'}. Peminjaman hanya dapat dilakukan pada jadwal piket.',
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  color: Color(0xFF92400E),
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                            ),
                          ],
                        ),
                      );
                    }
                  },
                ),
              ],
              const SizedBox(height: 20),

              // ==========================================
              // INFO KETERSEDIAAN RUANGAN & INFOKUS LIVE
              // ==========================================
              _buildLiveAvailabilitySection(),
              const SizedBox(height: 16),

              // ==========================================
              // DAFTAR MAHASISWA PIKET HARI INI
              // ==========================================
              _buildPiketTodaySection(auth),
              const SizedBox(height: 24),

              // ==========================================
              // STATUS PEMINJAMAN AKTIF
              // ==========================================
              const Text(
                'Status Peminjaman Anda',
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF0F172A),
                ),
              ),
              const SizedBox(height: 10),

              if (_isLoading)
                Container(
                  padding: const EdgeInsets.all(28),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: const Center(
                    child: SizedBox(
                      width: 24,
                      height: 24,
                      child: CircularProgressIndicator(strokeWidth: 2.5),
                    ),
                  ),
                )
              else if (_error != null)
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFFF1F2),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: const Color(0xFFFECDD3)),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.error_outline_rounded,
                        color: Color(0xFFE11D48),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          _error!,
                          style: const TextStyle(
                            fontSize: 12,
                            color: Color(0xFFE11D48),
                          ),
                        ),
                      ),
                      IconButton(
                        icon: const Icon(
                          Icons.refresh_rounded,
                          size: 18,
                          color: Color(0xFFE11D48),
                        ),
                        onPressed: _fetchActiveBorrowing,
                      ),
                    ],
                  ),
                )
              else if (_activeBorrowing != null)
                // Card Peminjaman Aktif (Sedang Dipinjam / Menunggu Verifikasi)
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(
                      color:
                          _activeBorrowing!['status'] == 'Menunggu Verifikasi'
                          ? const Color(0xFFF59E0B)
                          : const Color(0xFF6366F1),
                      width: 1.5,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.indigo.withValues(alpha: 0.06),
                        blurRadius: 14,
                        offset: const Offset(0, 6),
                      ),
                    ],
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color:
                                  _activeBorrowing!['status'] ==
                                      'Menunggu Verifikasi'
                                  ? const Color(0xFFFEF3C7)
                                  : const Color(0xFFEEF2FF),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Row(
                              children: [
                                Icon(
                                  _activeBorrowing!['status'] ==
                                          'Menunggu Verifikasi'
                                      ? Icons.hourglass_top_rounded
                                      : Icons.key_rounded,
                                  size: 14,
                                  color:
                                      _activeBorrowing!['status'] ==
                                          'Menunggu Verifikasi'
                                      ? const Color(0xFFD97706)
                                      : const Color(0xFF4F46E5),
                                ),
                                const SizedBox(width: 4),
                                Text(
                                  _activeBorrowing!['status'] ?? 'Dipinjam',
                                  style: TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.bold,
                                    color:
                                        _activeBorrowing!['status'] ==
                                            'Menunggu Verifikasi'
                                        ? const Color(0xFFD97706)
                                        : const Color(0xFF4F46E5),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Text(
                            '#TRX-${_activeBorrowing!['id']}',
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: Color(0xFF94A3B8),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),

                      // Nama Ruangan
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Icon(
                            Icons.meeting_room_outlined,
                            color: Color(0xFF4F46E5),
                            size: 20,
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${_activeBorrowing!['nama_ruangan']} (${_activeBorrowing!['kode_ruangan']})',
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.bold,
                                    color: Color(0xFF0F172A),
                                  ),
                                ),
                                Text(
                                  'Kategori: ${_activeBorrowing!['kategori']}',
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: Color(0xFF64748B),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),

                      // Infokus jika ada
                      if (_activeBorrowing!['kode_infokus'] != null) ...[
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            const Icon(
                              Icons.videocam_outlined,
                              color: Color(0xFF2563EB),
                              size: 20,
                            ),
                            const SizedBox(width: 10),
                            Text(
                              '${_activeBorrowing!['merk_model']} (${_activeBorrowing!['kode_infokus']})',
                              style: const TextStyle(
                                fontSize: 13,
                                color: Color(0xFF334155),
                              ),
                            ),
                          ],
                        ),
                      ],

                      const SizedBox(height: 10),
                      Row(
                        children: [
                          const Icon(
                            Icons.access_time_rounded,
                            color: Color(0xFF64748B),
                            size: 18,
                          ),
                          const SizedBox(width: 10),
                          Text(
                            'Dipinjam sejak: ${_formatDateTime(_activeBorrowing!['waktu_pinjam'])}',
                            style: const TextStyle(
                              fontSize: 11,
                              color: Color(0xFF64748B),
                            ),
                          ),
                        ],
                      ),

                      const SizedBox(height: 16),

                      // Tombol Aksi Status
                      if (_activeBorrowing!['status'] == 'Dipinjam')
                        ElevatedButton.icon(
                          onPressed: () {
                            Navigator.push(
                              context,
                              MaterialPageRoute(
                                builder: (_) => ScanQrScreen(
                                  mode: QrScanMode.kembali,
                                  transaksiId: _activeBorrowing!['id'],
                                ),
                              ),
                            ).then((_) => _refreshAllDashboardData());
                          },
                          icon: const Icon(
                            Icons.qr_code_scanner_rounded,
                            size: 18,
                          ),
                          label: const Text('Scan QR Pengembalian di Lobi TIK'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF059669),
                            foregroundColor: Colors.white,
                            minimumSize: const Size.fromHeight(44),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                        )
                      else
                        Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFEF3C7),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: const Row(
                            children: [
                              Icon(
                                Icons.info_outline,
                                color: Color(0xFFD97706),
                                size: 18,
                              ),
                              SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  'Silakan serahkan kunci fisik ke meja admin Lobi TIK untuk verifikasi akhir.',
                                  style: TextStyle(
                                    fontSize: 11,
                                    color: Color(0xFF92400E),
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                    ],
                  ),
                )
              else
                // Tidak ada peminjaman aktif
                Container(
                  padding: const EdgeInsets.all(22),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: const Color(0xFFECFDF5),
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: const Icon(
                          Icons.check_circle_outline_rounded,
                          color: Color(0xFF059669),
                          size: 28,
                        ),
                      ),
                      const SizedBox(width: 14),
                      const Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Tidak Ada Peminjaman Aktif',
                              style: TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.bold,
                                color: Color(0xFF0F172A),
                              ),
                            ),
                            SizedBox(height: 2),
                            Text(
                              'Kunci ruangan & infokus tersedia untuk dipinjam di Lobi TIK.',
                              style: TextStyle(
                                fontSize: 12,
                                color: Color(0xFF64748B),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),

              const SizedBox(height: 26),

              // ==========================================
              // PENGAJUAN / INFO JAM GANTI
              // ==========================================
              _buildJamGantiSection(auth),
              if (auth.isDosen || _jamGantiList.isNotEmpty)
                const SizedBox(height: 24),

              // ==========================================
              // JADWAL KELAS HARI INI (SENIN - JUMAT)
              // ==========================================
              _buildJadwalKelasSection(auth),

              const SizedBox(height: 26),

              // ==========================================
              // TOMBOL AKSI UTAMA (SCAN QR PINJAM & RIWAYAT)
              // ==========================================
              const Text(
                'Menu Peminjaman',
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF0F172A),
                ),
              ),
              const SizedBox(height: 12),

              // Hero Card: Scan QR Pinjam
              InkWell(
                onTap: () {
                  if (_activeBorrowing != null) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: Text(
                          'Anda masih memiliki peminjaman aktif (#TRX-${_activeBorrowing!['id']}). Selesaikan terlebih dahulu sebelum meminjam kembali.',
                        ),
                        backgroundColor: Colors.amber.shade900,
                      ),
                    );
                    return;
                  }

                  // Validasi Jadwal Piket Mahasiswa
                  if (auth.isMahasiswa && auth.hariPiket != null) {
                    final isAllDays = auth.hariPiket!.toLowerCase() == 'semua hari' ||
                        auth.identifier == 'tester';
                    final today = _getTodayIndonesianName();
                    if (!isAllDays &&
                        auth.hariPiket!.toLowerCase() != today.toLowerCase()) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text(
                            'Akses ditolak: Jadwal piket Anda hari ${auth.hariPiket}, bukan hari ini ($today).',
                          ),
                          backgroundColor: const Color(0xFFEF4444),
                        ),
                      );
                      return;
                    }
                  }

                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) =>
                          const ScanQrScreen(mode: QrScanMode.pinjam),
                    ),
                  ).then((_) => _refreshAllDashboardData());
                },
                borderRadius: BorderRadius.circular(20),
                child: Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                      colors: [Color(0xFF4F46E5), Color(0xFF6366F1)],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                    borderRadius: BorderRadius.circular(20),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.indigo.withValues(alpha: 0.3),
                        blurRadius: 16,
                        offset: const Offset(0, 8),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.2),
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: const Icon(
                          Icons.qr_code_scanner_rounded,
                          color: Colors.white,
                          size: 32,
                        ),
                      ),
                      const SizedBox(width: 16),
                      const Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Scan QR Peminjaman',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 16,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            SizedBox(height: 4),
                            Text(
                              'Scan QR Code harian di Lobi Gedung TIK untuk meminjam kunci & infokus',
                              style: TextStyle(
                                color: Colors.white70,
                                fontSize: 11,
                                height: 1.3,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const Icon(
                        Icons.chevron_right_rounded,
                        color: Colors.white70,
                      ),
                    ],
                  ),
                ),
              ),

              const SizedBox(height: 14),

              // Button Riwayat Peminjaman
              OutlinedButton.icon(
                onPressed: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const HistoryScreen()),
                  );
                },
                icon: const Icon(
                  Icons.receipt_long_rounded,
                  color: Color(0xFF4F46E5),
                ),
                label: const Text(
                  'Lihat Riwayat Peminjaman & Invoice Digital',
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: Color(0xFF4F46E5),
                  ),
                ),
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  side: const BorderSide(color: Color(0xFFC7D2FE), width: 1.5),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16),
                  ),
                  backgroundColor: Colors.white,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
