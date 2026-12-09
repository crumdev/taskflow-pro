export type DueKind = 'today' | 'overdue' | 'scheduled';

export interface DueInfo {
  kind: DueKind;
  iso: string;
}

export function getTodayISO(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysISO(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function addMonthsISO(iso: string, months: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  const clamped = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(day, lastDay)));
  return clamped.toISOString().slice(0, 10);
}

export function formatDueDate(isoDate: string, todayISO: string): DueInfo | null {
  if (!isoDate) return null;
  if (isoDate === todayISO) return { kind: 'today', iso: isoDate };
  return { kind: isoDate < todayISO ? 'overdue' : 'scheduled', iso: isoDate };
}
