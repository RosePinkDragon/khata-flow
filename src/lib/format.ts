const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrPreciseFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function sanitizeFiniteNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === 'string') {
    const cleaned = value.replace(/[₹,\s]/g, '');
    if (!cleaned) return fallback;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function clampNonNegative(value: unknown, fallback = 0): number {
  const num = sanitizeFiniteNumber(value, fallback);
  return num < 0 ? 0 : num;
}

export function parsePositiveAmount(value: unknown): number | null {
  const num = sanitizeFiniteNumber(value, NaN);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num * 100) / 100;
}

export function formatINR(amount: unknown, showPaise = false): string {
  const safe = sanitizeFiniteNumber(amount, 0);
  const rounded = showPaise ? safe : Math.round(safe);
  return showPaise
    ? inrPreciseFormatter.format(rounded)
    : inrFormatter.format(rounded);
}

export function formatINRCompact(amount: unknown): string {
  const safe = sanitizeFiniteNumber(amount, 0);
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1_00_00_000) {
    return `${sign}₹${(abs / 1_00_00_000).toFixed(2)}Cr`;
  }
  if (abs >= 1_00_000) {
    return `${sign}₹${(abs / 1_00_000).toFixed(2)}L`;
  }
  if (abs >= 1_000) {
    return `${sign}₹${(abs / 1_000).toFixed(1)}k`;
  }
  return formatINR(safe);
}

export function clampDueDay(day: unknown): number {
  const num = Math.round(sanitizeFiniteNumber(day, 5));
  if (num < 1) return 1;
  if (num > 31) return 31;
  return num;
}

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayISO(referenceDate: Date = new Date()): string {
  return toISODate(referenceDate);
}

export function parseISODate(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const parsed = new Date(y, m - 1, d);
  if (
    parsed.getFullYear() !== y ||
    parsed.getMonth() !== m - 1 ||
    parsed.getDate() !== d
  ) {
    return null;
  }
  return parsed;
}

export function formatDateIN(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = parseISODate(iso);
  if (!d) return '—';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMonthYearIN(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = parseISODate(iso);
  if (!d) return '—';
  return d.toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });
}

export function getNextDueDate(
  dueDay: number,
  referenceDate: Date = new Date(),
): Date {
  const safeDay = clampDueDay(dueDay);
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  const daysInThisMonth = new Date(year, month + 1, 0).getDate();
  const clampedThisMonth = Math.min(safeDay, daysInThisMonth);
  const candidate = new Date(year, month, clampedThisMonth);

  const todayStart = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );

  if (candidate.getTime() >= todayStart.getTime()) {
    return candidate;
  }

  const nextMonthYear = month === 11 ? year + 1 : year;
  const nextMonth = (month + 1) % 12;
  const daysInNextMonth = new Date(nextMonthYear, nextMonth + 1, 0).getDate();
  return new Date(nextMonthYear, nextMonth, Math.min(safeDay, daysInNextMonth));
}

export function getDaysUntilDue(
  dueDay: number,
  referenceDate: Date = new Date(),
): number {
  const todayStart = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  const next = getNextDueDate(dueDay, referenceDate);
  const diffMs = next.getTime() - todayStart.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function formatOrdinalDay(day: number): string {
  const safe = clampDueDay(day);
  const mod100 = safe % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${safe}th`;
  switch (safe % 10) {
    case 1:
      return `${safe}st`;
    case 2:
      return `${safe}nd`;
    case 3:
      return `${safe}rd`;
    default:
      return `${safe}th`;
  }
}
