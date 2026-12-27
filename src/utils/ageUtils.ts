export const MIN_AGE = 16;

export function buildBirthDate(day: string, month: string, year: string, today: Date = new Date()): string | null {
  if (!/^\d{1,2}$/.test(day.trim()) || !/^\d{1,2}$/.test(month.trim()) || !/^\d{4}$/.test(year.trim())) {
    return null;
  }
  const d = Number.parseInt(day, 10);
  const m = Number.parseInt(month, 10);
  const y = Number.parseInt(year, 10);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  if (y < 1900) return null;

  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;

  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  if (date.getTime() > todayUtc) return null;

  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function computeAge(isoDate: string, today: Date = new Date()): number {
  const [y, m, d] = isoDate.split('-').map((n) => Number.parseInt(n, 10));
  let age = today.getFullYear() - y;
  const monthDiff = today.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < d)) age--;
  return age;
}

export function isUnderMinAge(isoDate: string, today: Date = new Date()): boolean {
  return computeAge(isoDate, today) < MIN_AGE;
}

export function formatBirthDateInput(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}

export function parseBirthDate(text: string): string | null {
  const [day = '', month = '', year = ''] = text.split('/');
  return buildBirthDate(day, month, year);
}
