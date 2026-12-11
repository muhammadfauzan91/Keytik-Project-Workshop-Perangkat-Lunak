export const TINGKAT_KELAS_MAP = {
  1: ['TI.1A', 'TI.1B', 'TI.1C', 'TI.1D', 'TI.1E'],
  2: ['TI.2A', 'TI.2B', 'TI.2C', 'TI.2D', 'TI.2E'],
  3: ['TI.3A', 'TI.3B', 'TI.3C', 'TI.3D', 'TI.3E'],
  4: ['TI.4A', 'TI.4B', 'TI.4C', 'TI.4D', 'TI.4E'],
};

export const ALL_KELAS_GROUPS = [
  { label: 'Tingkat 1 (Semester 1–2)', options: TINGKAT_KELAS_MAP[1] },
  { label: 'Tingkat 2 (Semester 3–4)', options: TINGKAT_KELAS_MAP[2] },
  { label: 'Tingkat 3 (Semester 5–6)', options: TINGKAT_KELAS_MAP[3] },
  { label: 'Tingkat 4 (Semester 7–8)', options: TINGKAT_KELAS_MAP[4] },
];

export const getTingkatFromSemester = (semester) => {
  const sem = parseInt(semester, 10) || 1;
  return Math.min(4, Math.max(1, Math.ceil(sem / 2)));
};

export const getKelasOptionsBySemester = (semester) => {
  const tingkat = getTingkatFromSemester(semester);
  return TINGKAT_KELAS_MAP[tingkat] || TINGKAT_KELAS_MAP[1];
};

export const normalizeKelasCode = (rawKelas) => {
  if (!rawKelas) return '';
  return String(rawKelas).trim().toUpperCase().replace('-', '.');
};

/**
 * Menyesuaikan pilihan kelas saat semester/tingkat berubah.
 * Mencoba mempertahankan huruf kelas (A-E) jika ada, jika tidak fallback ke kelas pertama tingkat baru.
 */
export const syncKelasWithSemester = (newSemester, currentKelas) => {
  const options = getKelasOptionsBySemester(newSemester);
  const normalized = normalizeKelasCode(currentKelas);
  if (options.includes(normalized)) return normalized;

  const suffix = normalized.slice(-1);
  if (['A', 'B', 'C', 'D', 'E'].includes(suffix)) {
    const matched = options.find((opt) => opt.endsWith(suffix));
    if (matched) return matched;
  }

  return options[0];
};
