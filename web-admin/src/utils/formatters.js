/**
 * Helper pemformatan tanggal, waktu WIB, dan durasi bersih untuk Web Admin KEYTIK
 */

export const formatDateTimeWIB = (isoString) => {
  if (!isoString) return '-';
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return String(isoString);
    const formatted = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(date);
    return `${formatted} WIB`;
  } catch {
    return String(isoString);
  }
};

export const getWibDateKey = (isoString) => {
  if (!isoString) return '';
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '';
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    return y && m && d ? `${y}-${m}-${d}` : '';
  } catch {
    return '';
  }
};

export const getTodayWibKey = () => getWibDateKey(new Date().toISOString());

export const formatDurationClean = (minutesInput) => {
  if (minutesInput === null || minutesInput === undefined || minutesInput === '') {
    return '-';
  }
  const m = parseInt(minutesInput, 10);
  if (isNaN(m)) return String(minutesInput);
  if (m < 60) {
    return `${m} menit`;
  }
  const hours = Math.floor(m / 60);
  const remainingMinutes = m % 60;
  return `${hours} jam${remainingMinutes > 0 ? ` ${remainingMinutes} menit` : ''}`;
};
