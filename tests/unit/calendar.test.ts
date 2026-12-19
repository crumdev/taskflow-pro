import { describe, expect, it } from 'vitest';
import {
  buildIcsCalendar,
  calendarExportForTask,
  escapeIcsText,
  foldIcsLine,
  googleCalendarUrl,
} from '../../src/domain/calendar';
import { task } from './fixtures';

const dueTask = task({
  id: 'task-bell',
  title: 'Bell schedule; duty, roster',
  notes: 'Line one\nLine two',
  dueDate: '2026-12-15',
  assigneeUid: 'staff-sarah',
});

describe('escapeIcsText', () => {
  it('escapes backslash, semicolon, comma, and newlines', () => {
    expect(escapeIcsText('a\\b;c,d\ne')).toBe('a\\\\b\\;c\\,d\\ne');
  });
});

describe('foldIcsLine', () => {
  it('leaves a short line unchanged', () => {
    expect(foldIcsLine('SUMMARY:Short')).toBe('SUMMARY:Short');
  });

  it('folds a long line at 75 octets with a leading space on continuation lines', () => {
    const folded = foldIcsLine(`SUMMARY:${'A'.repeat(80)}`);
    const lines = folded.split('\r\n');
    expect(lines[0].length).toBeLessThanOrEqual(75);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.slice(1).every((line) => line.startsWith(' '))).toBe(true);
    expect(lines.map((line, index) => (index === 0 ? line : line.slice(1))).join('')).toBe(`SUMMARY:${'A'.repeat(80)}`);
  });
});

describe('calendarExportForTask', () => {
  it('disables calendar export for an archived task', () => {
    const exported = calendarExportForTask(task({
      id: 'archived-due',
      title: 'Archived drill',
      dueDate: '2026-12-15',
      archived: true,
    }));
    expect(exported.enabled).toBe(false);
    expect(exported.googleUrl).toBeNull();
    expect(exported.ics).toBeNull();
  });
});

describe('googleCalendarUrl', () => {
  it('builds an all-day Google Calendar template URL for the due date', () => {
    const url = googleCalendarUrl(dueTask);
    expect(url).toContain('https://calendar.google.com/calendar/render?');
    expect(url).toContain('action=TEMPLATE');
    expect(url).toContain('dates=20261215%2F20261216');
    expect(new URL(url!).searchParams.get('text')).toBe('Bell schedule; duty, roster');
    expect(new URL(url!).searchParams.get('dates')).toBe('20261215/20261216');
  });

  it('returns null when the task has no due date', () => {
    expect(googleCalendarUrl(task({ dueDate: '' }))).toBeNull();
  });
});

describe('buildIcsCalendar', () => {
  it('writes a one-time all-day VEVENT with escaped text and CRLF lines', () => {
    const ics = buildIcsCalendar(dueTask, { stamp: '20261219T120000Z' });
    expect(ics).toBeTruthy();
    if (!ics) throw new Error('expected an ICS calendar');
    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('VERSION:2.0\r\n');
    expect(ics).toContain('BEGIN:VEVENT\r\n');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261215\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20261216\r\n');
    expect(ics).toContain('SUMMARY:Bell schedule\\; duty\\, roster\r\n');
    expect(ics).toContain('DESCRIPTION:Line one\\nLine two\r\n');
    expect(ics).toContain('UID:task-bell@taskflow-pro\r\n');
    expect(ics).toContain('DTSTAMP:20261219T120000Z\r\n');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).not.toContain('RRULE');
  });

  it('returns null when the task has no due date', () => {
    expect(buildIcsCalendar(task({ dueDate: '' }))).toBeNull();
  });
});

describe('calendarExportForTask', () => {
  it('exposes both export actions only when a due date exists', () => {
    const ready = calendarExportForTask(dueTask);
    expect(ready.enabled).toBe(true);
    expect(ready.googleUrl).toContain('calendar.google.com');
    expect(ready.ics).toContain('BEGIN:VEVENT');
    expect(ready.filename).toBe('task-bell.ics');

    const missing = calendarExportForTask(task({ dueDate: '' }));
    expect(missing).toEqual({
      enabled: false,
      googleUrl: null,
      ics: null,
      filename: null,
      reason: 'Add a due date before exporting this task to a calendar.',
    });
  });
});
