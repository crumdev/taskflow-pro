import { addDaysISO } from './dates';
import type { Task } from './types';

const NO_DUE_DATE = 'Add a due date before exporting this task to a calendar.';

export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n/g, '\n')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/** Fold a content line at 75 octets. Continuation lines start with a single space. */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;

  const parts: string[] = [];
  let current = '';
  let currentBytes = 0;
  let limit = 75;

  for (const char of line) {
    const size = encoder.encode(char).length;
    if (currentBytes + size > limit) {
      parts.push(current);
      current = char;
      currentBytes = size;
      limit = 74;
    } else {
      current += char;
      currentBytes += size;
    }
  }
  if (current) parts.push(current);
  return parts.map((part, index) => (index === 0 ? part : ` ${part}`)).join('\r\n');
}

function compactDate(iso: string): string {
  return iso.replace(/-/g, '');
}

function hasDueDate(task: Task): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate);
}

function eventDetails(task: Task): string {
  return [task.notes, task.tags.length ? `Tags: ${task.tags.join(', ')}` : '']
    .filter(Boolean)
    .join('\n');
}

export function googleCalendarUrl(task: Task): string | null {
  if (!hasDueDate(task)) return null;
  const start = compactDate(task.dueDate);
  const end = compactDate(addDaysISO(task.dueDate, 1));
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: task.title,
    dates: `${start}/${end}`,
    details: eventDetails(task),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function stampNow(stamp?: string): string {
  if (stamp) return stamp;
  return new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function buildIcsCalendar(task: Task, options: { stamp?: string } = {}): string | null {
  if (!hasDueDate(task)) return null;
  const start = compactDate(task.dueDate);
  const end = compactDate(addDaysISO(task.dueDate, 1));
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TaskFlow Pro//School Staff Workspace//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${task.id}@taskflow-pro`,
    `DTSTAMP:${stampNow(options.stamp)}`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${escapeIcsText(task.title)}`,
    `DESCRIPTION:${escapeIcsText(eventDetails(task))}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

const ARCHIVED = 'Archived tasks cannot be exported to a calendar.';

export function calendarExportForTask(task: Task): {
  enabled: boolean;
  googleUrl: string | null;
  ics: string | null;
  filename: string | null;
  reason: string;
} {
  if (task.archived === true) {
    return { enabled: false, googleUrl: null, ics: null, filename: null, reason: ARCHIVED };
  }
  const googleUrl = googleCalendarUrl(task);
  const ics = buildIcsCalendar(task);
  if (!googleUrl || !ics) {
    return { enabled: false, googleUrl: null, ics: null, filename: null, reason: NO_DUE_DATE };
  }
  return {
    enabled: true,
    googleUrl,
    ics,
    filename: `${task.id}.ics`,
    reason: '',
  };
}
