export function formatINR(num) {
  const val = Number(num) || 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(val));
}

export function formatRupee(num) {
  const val = Number(num) || 0;
  const sign = val < 0 ? '−' : '';
  return `${sign}₹${formatINR(val)}`;
}

export function formatCompactINR(num) {
  const val = Number(num) || 0;
  if (val >= 100000) {
    return `₹${(val / 100000).toFixed(val % 100000 === 0 ? 0 : 1)}L`;
  }
  if (val >= 1000) {
    return `₹${Math.round(val / 1000)}k`;
  }
  return `₹${Math.round(val)}`;
}

export function formatSignedRupee(num, type) {
  if (type === 'CREDIT') return `+₹${formatINR(num)}`;
  if (type === 'DEBIT') return `−₹${formatINR(num)}`;
  return num >= 0 ? `+₹${formatINR(num)}` : `−₹${formatINR(num)}`;
}

export function formatDateDDMMYYYY(iso) {
  if (!iso || typeof iso !== 'string') return '';
  const parts = iso.split('-');
  return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : iso;
}

export function formatDateSlash(iso) {
  if (!iso || typeof iso !== 'string') return '';
  const parts = iso.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
}

export function formatPlainNumber(num) {
  const val = Number(num) || 0;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(val));
}

export function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getNiceChartMax(maxVal) {
  if (maxVal <= 0) return 100000;
  if (maxVal <= 100000) return 100000;
  const step = 25000;
  return Math.ceil(maxVal / step) * step;
}
