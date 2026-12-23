// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  ID_MAX: 128,
  DISPLAY_NAME_MAX: 80,
  EMAIL_MAX: 160,
  BUDGET_NAME_MAX: 50,
  MERCHANT_MAX: 80,
  CATEGORY_MAX: 50,
  NOTE_MAX: 200,
  SYMBOL_MAX: 12,
  HOLDING_NAME_MAX: 80,
  GOAL_NAME_MAX: 60,
  AMOUNT_MAX: 1_000_000_000,
  EXPENSE_RATIO_MAX: 5,
  EMERGENCY_MONTHS_MIN: 1,
  EMERGENCY_MONTHS_MAX: 36,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const SYMBOL_PATTERN = /^[A-Z0-9.-]{1,12}$/;

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function sanitizeText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function sanitizeSymbol(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9.-]/g, '')
    .slice(0, FIELD_LIMITS.SYMBOL_MAX);
}

export function makeSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'item';
  const rand = Math.random().toString(36).slice(2, 9);
  return `${cleanPrefix}_${Date.now().toString(36)}_${rand}`;
}

export function isValidIsoDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00`);
  return !Number.isNaN(parsed.getTime());
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}
