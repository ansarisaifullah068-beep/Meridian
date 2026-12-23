import { CurrencyCode } from '../types/finance';

const CURRENCY_LOCALE: Record<CurrencyCode, string> = {
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
  CAD: 'en-CA',
  AUD: 'en-AU',
  INR: 'en-IN',
  JPY: 'ja-JP',
};

export function formatMoney(
  value: number,
  currency: CurrencyCode = 'USD',
  opts: { decimals?: number; compact?: boolean; signed?: boolean } = {},
): string {
  const safeVal = Number.isFinite(value) ? value : 0;
  const decimals = opts.decimals ?? (currency === 'JPY' ? 0 : Math.abs(safeVal) >= 10000 ? 0 : 2);
  const formatter = new Intl.NumberFormat(CURRENCY_LOCALE[currency] || 'en-US', {
    style: 'currency',
    currency,
    notation: opts.compact ? 'compact' : 'standard',
    minimumFractionDigits: opts.compact ? 0 : decimals,
    maximumFractionDigits: opts.compact ? 1 : decimals,
  });
  const formatted = formatter.format(Math.abs(safeVal));
  if (opts.signed) {
    if (safeVal > 0) return `+${formatted}`;
    if (safeVal < 0) return `-${formatted}`;
    return formatted;
  }
  return safeVal < 0 ? `-${formatted}` : formatted;
}

export function formatPct(value: number, opts: { decimals?: number; signed?: boolean } = {}): string {
  const safe = Number.isFinite(value) ? value : 0;
  const decimals = opts.decimals ?? 1;
  const body = `${Math.abs(safe).toFixed(decimals)}%`;
  if (opts.signed) {
    if (safe > 0) return `+${body}`;
    if (safe < 0) return `-${body}`;
  }
  return safe < 0 ? `-${body}` : body;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatShortDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function downloadCsv(filename: string, rows: (string | number | boolean)[][]): void {
  const escape = (cell: string | number | boolean) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = rows.map((row) => row.map(escape).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
