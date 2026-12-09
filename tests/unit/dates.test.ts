import { describe, expect, it } from 'vitest';
import { addDaysISO, addMonthsISO, formatDueDate, getTodayISO } from '../../src/domain/dates';

describe('calendar dates', () => {
  it('formats today in the local timezone', () => {
    expect(getTodayISO(new Date(2026, 0, 5, 23, 30, 0))).toBe('2026-01-05');
  });

  it('adds days across month boundaries', () => {
    expect(addDaysISO('2026-03-15', 7)).toBe('2026-03-22');
    expect(addDaysISO('2026-12-30', 5)).toBe('2027-01-04');
  });

  it('clamps month addition to the last real day of the month', () => {
    expect(addMonthsISO('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsISO('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonthsISO('2026-01-31', 3)).toBe('2026-04-30');
    expect(addMonthsISO('2026-11-30', 3)).toBe('2027-02-28');
  });
});

describe('formatDueDate', () => {
  const today = '2026-12-09';

  it('classifies today, overdue, and scheduled dates', () => {
    expect(formatDueDate('2026-12-09', today)?.kind).toBe('today');
    expect(formatDueDate('2026-12-08', today)?.kind).toBe('overdue');
    expect(formatDueDate('2026-12-10', today)?.kind).toBe('scheduled');
  });

  it('returns null when there is no due date', () => {
    expect(formatDueDate('', today)).toBeNull();
  });
});
