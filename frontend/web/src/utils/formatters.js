import Decimal from 'decimal.js';

export function formatMoney(amount, currency = 'USD') {
  const num = new Decimal(amount || 0).toNumber();
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${currency} ${new Decimal(amount || 0).toFixed(2)}`;
  }
}

export function formatDate(value, format = 'YYYY-MM-DD') {
  if (!value) return '—';
  const iso = String(value).slice(0, 10);
  const [year, month, day] = iso.split('-');
  if (!year || !month || !day) return iso;
  if (format === 'DD/MM/YYYY') return `${day}/${month}/${year}`;
  if (format === 'MM/DD/YYYY') return `${month}/${day}/${year}`;
  return `${year}-${month}-${day}`;
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function statusTone(status) {
  if (status === 'paid') return 'success';
  if (status === 'overdue') return 'danger';
  if (status === 'partially_paid') return 'warning';
  return 'neutral';
}
