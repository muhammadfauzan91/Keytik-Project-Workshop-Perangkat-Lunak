import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../core/constants/api_constants.dart';
import '../../core/services/api_service.dart';

class AjukanJamGantiScreen extends StatefulWidget {
  const AjukanJamGantiScreen({super.key});

  @override
  State<AjukanJamGantiScreen> createState() => _AjukanJamGantiScreenState();
}

class _AjukanJamGantiScreenState extends State<AjukanJamGantiScreen> {
  static const List<String> _kelasOptions = [
    'TI.1A', 'TI.1B', 'TI.1C', 'TI.1D', 'TI.1E',
    'TI.2A', 'TI.2B', 'TI.2C', 'TI.2D', 'TI.2E',
    'TI.3A', 'TI.3B', 'TI.3C', 'TI.3D', 'TI.3E',
    'TI.4A', 'TI.4B', 'TI.4C', 'TI.4D', 'TI.4E',
  ];

  final _formKey = GlobalKey<FormState>();
  final _mataKuliahController = TextEditingController();
  final _keteranganController = TextEditingController();

  late DateTime _selectedDate;
  TimeOfDay _jamMulai = const TimeOfDay(hour: 8, minute: 0);
  TimeOfDay _jamSelesai = const TimeOfDay(hour: 10, minute: 0);
  String _selectedKelas = 'TI.3E';

  bool _isCheckingRooms = false;
  bool _hasCheckedRooms = false;
  String? _roomCheckMessage;
  List<dynamic> _availableRooms = [];
  int? _selectedRuanganId;

  bool _isSubmitting = false;

  @override
  void initState() {
    super.initState();
    final wibNow = DateTime.now().toUtc().add(const Duration(hours: 7));
    _selectedDate = DateTime(wibNow.year, wibNow.month, wibNow.day);
  }

  @override
  void dispose() {
    _mataKuliahController.dispose();
    _keteranganController.dispose();
    super.dispose();
  }

  String _formatDateApi(DateTime dt) {
    final y = dt.year.toString().padLeft(4, '0');
    final m = dt.month.toString().padLeft(2, '0');
    final d = dt.day.toString().padLeft(2, '0');
    return '$y-$m-$d';
  }

  String _formatDateReadable(DateTime dt) {
    try {
      return DateFormat('EEEE, dd MMMM yyyy', 'id_ID').format(dt);
    } catch (_) {
      return _formatDateApi(dt);
    }
  }

  String _formatTime(TimeOfDay t) {
    final h = t.hour.toString().padLeft(2, '0');
    final m = t.minute.toString().padLeft(2, '0');
    return '$h:$m';
  }

  int _toMinutes(TimeOfDay t) => t.hour * 60 + t.minute;

  void _resetRoomCheck() {
    _hasCheckedRooms = false;
    _availableRooms = [];
    _selectedRuanganId = null;
    _roomCheckMessage = null;
  }

  Future<void> _pickDate() async {
    final wibNow = DateTime.now().toUtc().add(const Duration(hours: 7));
    final minDate = DateTime(wibNow.year, wibNow.month, wibNow.day);

    final picked = await showDatePicker(
      context: context,
      initialDate: _selectedDate.isBefore(minDate) ? minDate : _selectedDate,
      firstDate: minDate,
      lastDate: minDate.add(const Duration(days: 90)),
    );

    if (picked != null && mounted) {
      setState(() {
        _selectedDate = picked;
        _resetRoomCheck();
      });
    }
  }

  Future<void> _pickTime({required bool isStart}) async {
    final picked = await showTimePicker(
      context: context,
      initialTime: isStart ? _jamMulai : _jamSelesai,
      builder: (context, child) {
        return MediaQuery(
          data: MediaQuery.of(context).copyWith(alwaysUse24HourFormat: true),
          child: child ?? const SizedBox.shrink(),
        );
      },
    );

    if (picked != null && mounted) {
      setState(() {
        if (isStart) {
          _jamMulai = picked;
        } else {
          _jamSelesai = picked;
        }
        _resetRoomCheck();
      });
    }
  }

  Future<void> _checkAvailableRooms() async {
    if (_toMinutes(_jamMulai) >= _toMinutes(_jamSelesai)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Jam selesai harus lebih besar daripada jam mulai.'),
          backgroundColor: Color(0xFFEF4444),
        ),
      );
      return;
    }

    setState(() {
      _isCheckingRooms = true;
      _hasCheckedRooms = false;
      _selectedRuanganId = null;
      _roomCheckMessage = null;
    });

    try {
      final tgl = _formatDateApi(_selectedDate);
      final jm = _formatTime(_jamMulai);
      final js = _formatTime(_jamSelesai);
      final url =
          '${ApiConstants.jamGantiAvailableRooms}?tanggal=$tgl&jam_mulai=$jm&jam_selesai=$js';

      final res = await ApiService.get(url);
      if (res['success'] == true && mounted) {
        final rooms = (res['data'] as List<dynamic>?) ?? [];
        setState(() {
          _availableRooms = rooms;
          _hasCheckedRooms = true;
          _roomCheckMessage = rooms.isEmpty
              ? 'Semua ruangan penuh/bentrok pada waktu tersebut. Coba ubah jam atau tanggal.'
              : 'Ditemukan ${rooms.length} ruangan kosong (bebas bentrok jadwal).';
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _hasCheckedRooms = false;
          _roomCheckMessage = e.toString();
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(e.toString()),
            backgroundColor: const Color(0xFFEF4444),
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isCheckingRooms = false);
      }
    }
  }

  Future<void> _submitJamGanti() async {
    if (!_hasCheckedRooms || _selectedRuanganId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Silakan klik "Cek Ruangan Kosong" dan pilih ruangan terlebih dahulu.',
          ),
          backgroundColor: Color(0xFFD97706),
        ),
      );
      return;
    }

    if (!_formKey.currentState!.validate()) return;

    setState(() => _isSubmitting = true);

    try {
      final res = await ApiService.post(ApiConstants.jamGantiList, {
        'tanggal': _formatDateApi(_selectedDate),
        'jam_mulai': _formatTime(_jamMulai),
        'jam_selesai': _formatTime(_jamSelesai),
        'ruangan_id': _selectedRuanganId,
        'kelas': _selectedKelas,
        'mata_kuliah': _mataKuliahController.text.trim(),
        'keterangan': _keteranganController.text.trim().isEmpty
            ? null
            : _keteranganController.text.trim(),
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
                Icon(Icons.check_circle_rounded, color: Color(0xFF059669)),
                SizedBox(width: 8),
                Text('Jam Ganti Tersimpan!', style: TextStyle(fontSize: 16)),
              ],
            ),
            content: Text(
              res['message'] ??
                  'Pengajuan jam ganti berhasil disimpan dan mahasiswa kelas $_selectedKelas akan menerima informasinya.',
              style: const TextStyle(fontSize: 13),
            ),
            actions: [
              ElevatedButton(
                onPressed: () => Navigator.pop(ctx),
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF4F46E5),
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
    } catch (e) {
      if (mounted) {
        showDialog(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Row(
              children: [
                Icon(Icons.error_outline_rounded, color: Color(0xFFEF4444)),
                SizedBox(width: 8),
                Text('Gagal Mengajukan Jam Ganti', style: TextStyle(fontSize: 15)),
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
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        title: const Text(
          'Ajukan Jam Ganti (Kelas Pengganti)',
          style: TextStyle(
            fontSize: 15.5,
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
              // Info Banner
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: const Color(0xFFEEF2FF),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: const Color(0xFFC7D2FE)),
                ),
                child: const Row(
                  children: [
                    Icon(
                      Icons.event_repeat_rounded,
                      color: Color(0xFF4F46E5),
                      size: 20,
                    ),
                    SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'Pilih tanggal dan jam pengganti, lalu cek ruangan kosong agar tidak bentrok dengan jadwal reguler maupun jam ganti dosen lain.',
                        style: TextStyle(
                          fontSize: 11.5,
                          color: Color(0xFF3730A3),
                          height: 1.35,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),

              // 1. Pilih Tanggal
              const Text(
                'Tanggal Pengganti *',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF1E293B),
                ),
              ),
              const SizedBox(height: 6),
              InkWell(
                onTap: _pickDate,
                borderRadius: BorderRadius.circular(12),
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 14,
                  ),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFCBD5E1)),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.calendar_today_rounded,
                        size: 18,
                        color: Color(0xFF4F46E5),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          _formatDateReadable(_selectedDate),
                          style: const TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF0F172A),
                          ),
                        ),
                      ),
                      const Text(
                        'Ubah',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                          color: Color(0xFF4F46E5),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),

              // 2. Pilih Jam Mulai & Jam Selesai
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Jam Mulai *',
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.bold,
                            color: Color(0xFF1E293B),
                          ),
                        ),
                        const SizedBox(height: 6),
                        InkWell(
                          onTap: () => _pickTime(isStart: true),
                          borderRadius: BorderRadius.circular(12),
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 14,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: const Color(0xFFCBD5E1),
                              ),
                            ),
                            child: Row(
                              children: [
                                const Icon(
                                  Icons.access_time_rounded,
                                  size: 18,
                                  color: Color(0xFF4F46E5),
                                ),
                                const SizedBox(width: 8),
                                Text(
                                  _formatTime(_jamMulai),
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.bold,
                                    color: Color(0xFF0F172A),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Jam Selesai *',
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.bold,
                            color: Color(0xFF1E293B),
                          ),
                        ),
                        const SizedBox(height: 6),
                        InkWell(
                          onTap: () => _pickTime(isStart: false),
                          borderRadius: BorderRadius.circular(12),
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 14,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: const Color(0xFFCBD5E1),
                              ),
                            ),
                            child: Row(
                              children: [
                                const Icon(
                                  Icons.schedule_rounded,
                                  size: 18,
                                  color: Color(0xFF4F46E5),
                                ),
                                const SizedBox(width: 8),
                                Text(
                                  _formatTime(_jamSelesai),
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.bold,
                                    color: Color(0xFF0F172A),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),

              // 3. Tombol Cek Ruangan Kosong
              OutlinedButton.icon(
                onPressed: _isCheckingRooms ? null : _checkAvailableRooms,
                icon: _isCheckingRooms
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.search_rounded, size: 18),
                label: Text(
                  _isCheckingRooms
                      ? 'Memeriksa Jadwal Ruangan...'
                      : 'Cek Ruangan Kosong',
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                style: OutlinedButton.styleFrom(
                  foregroundColor: const Color(0xFF4F46E5),
                  side: const BorderSide(color: Color(0xFF4F46E5), width: 1.5),
                  backgroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 13),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
              ),

              if (_roomCheckMessage != null) ...[
                const SizedBox(height: 10),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 9,
                  ),
                  decoration: BoxDecoration(
                    color: _availableRooms.isNotEmpty
                        ? const Color(0xFFECFDF5)
                        : const Color(0xFFFEF3C7),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: _availableRooms.isNotEmpty
                          ? const Color(0xFFA7F3D0)
                          : const Color(0xFFFDE68A),
                    ),
                  ),
                  child: Text(
                    _roomCheckMessage!,
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                      color: _availableRooms.isNotEmpty
                          ? const Color(0xFF065F46)
                          : const Color(0xFF92400E),
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 16),

              // 4. Dropdown Ruangan Kosong (Teori & Lab)
              const Text(
                'Pilih Ruangan Kosong (Teori & Lab) *',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF1E293B),
                ),
              ),
              const SizedBox(height: 6),
              DropdownButtonFormField<int>(
                key: ValueKey('gg_ruang_${_selectedRuanganId ?? ''}_${_availableRooms.length}'),
                initialValue: _selectedRuanganId,
                isExpanded: true,
                decoration: InputDecoration(
                  hintText: _hasCheckedRooms
                      ? (_availableRooms.isEmpty
                          ? 'Tidak ada ruangan kosong'
                          : 'Pilih ruangan yang tersedia')
                      : 'Klik "Cek Ruangan Kosong" terlebih dahulu',
                  filled: true,
                  fillColor: Colors.white,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                  prefixIcon: const Icon(Icons.meeting_room_outlined),
                ),
                items: _availableRooms.map<DropdownMenuItem<int>>((r) {
                  final id = r['id'] as int;
                  return DropdownMenuItem<int>(
                    value: id,
                    child: Text(
                      '${r['kode_ruangan']} - ${r['nama_ruangan']} (${r['kategori']})',
                      style: const TextStyle(fontSize: 13),
                      overflow: TextOverflow.ellipsis,
                    ),
                  );
                }).toList(),
                onChanged: _hasCheckedRooms && _availableRooms.isNotEmpty
                    ? (val) => setState(() => _selectedRuanganId = val)
                    : null,
                validator: (val) =>
                    val == null ? 'Ruangan kosong wajib dipilih' : null,
              ),
              const SizedBox(height: 16),

              // 5. Dropdown Kelas Seragam
              const Text(
                'Kelas Mahasiswa *',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF1E293B),
                ),
              ),
              const SizedBox(height: 6),
              DropdownButtonFormField<String>(
                key: ValueKey('gg_kelas_$_selectedKelas'),
                initialValue: _selectedKelas,
                isExpanded: true,
                decoration: InputDecoration(
                  filled: true,
                  fillColor: Colors.white,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                  prefixIcon: const Icon(Icons.school_outlined),
                ),
                items: _kelasOptions.map<DropdownMenuItem<String>>((k) {
                  return DropdownMenuItem<String>(
                    value: k,
                    child: Text(k, style: const TextStyle(fontSize: 13)),
                  );
                }).toList(),
                onChanged: (val) {
                  if (val != null) setState(() => _selectedKelas = val);
                },
                validator: (val) =>
                    val == null || val.isEmpty ? 'Kelas wajib dipilih' : null,
              ),
              const SizedBox(height: 16),

              // 6. Input Mata Kuliah
              const Text(
                'Mata Kuliah *',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF1E293B),
                ),
              ),
              const SizedBox(height: 6),
              TextFormField(
                controller: _mataKuliahController,
                decoration: InputDecoration(
                  hintText: 'Contoh: Workshop Pengembangan Perangkat Lunak',
                  filled: true,
                  fillColor: Colors.white,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                  prefixIcon: const Icon(Icons.menu_book_rounded),
                ),
                style: const TextStyle(fontSize: 13),
                validator: (val) {
                  if (val == null || val.trim().isEmpty) {
                    return 'Nama mata kuliah wajib diisi';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 16),

              // 7. Keterangan Opsional
              const Text(
                'Keterangan Tambahan (Opsional)',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF1E293B),
                ),
              ),
              const SizedBox(height: 6),
              TextFormField(
                controller: _keteranganController,
                maxLines: 2,
                decoration: InputDecoration(
                  hintText: 'Contoh: Pengganti pertemuan minggu lalu / kuis',
                  filled: true,
                  fillColor: Colors.white,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                style: const TextStyle(fontSize: 13),
              ),
              const SizedBox(height: 26),

              // 8. Tombol Simpan Jam Ganti
              ElevatedButton.icon(
                onPressed: _isSubmitting ? null : _submitJamGanti,
                icon: _isSubmitting
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : const Icon(Icons.save_rounded, size: 19),
                label: Text(
                  _isSubmitting ? 'Menyimpan...' : 'Simpan Jam Ganti',
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF4F46E5),
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 15),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                  elevation: 2,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
