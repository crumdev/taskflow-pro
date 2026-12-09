import { safeCssColor } from './escape';
import type { Audience, Member, Priority, Project, Recurrence, Role, Task, TaskStatus } from './types';

const STATUSES = new Set<TaskStatus>(['todo', 'inprogress', 'done']);
const PRIORITIES = new Set<Priority>(['low', 'medium', 'high', 'urgent']);
const RECURRENCES = new Set<Recurrence>(['none', 'weekly', 'monthly', 'quarterly']);
const AUDIENCES = new Set<Audience>(['staff', 'families']);
const ROLES = new Set<Role>(['admin', 'teacher', 'parent']);

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function oneOf<T extends string>(value: unknown, allowed: Set<T>, fallback: T): T {
  return typeof value === 'string' && allowed.has(value as T) ? (value as T) : fallback;
}

/** Keep only staff-work fields. Student names and identifiers are not part of the model. */
export function sanitizeTask(input: unknown): Task | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;
  if (typeof raw.id !== 'string' || !raw.id || typeof raw.title !== 'string' || !raw.title.trim()) return null;

  const subtasks = Array.isArray(raw.subtasks)
    ? raw.subtasks.flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const subtask = item as Record<string, unknown>;
        if (typeof subtask.id !== 'string' || typeof subtask.title !== 'string') return [];
        return [{ id: subtask.id, title: subtask.title, done: Boolean(subtask.done) }];
      })
    : [];

  return {
    id: raw.id,
    title: raw.title.trim(),
    status: oneOf(raw.status, STATUSES, 'todo'),
    priority: oneOf(raw.priority, PRIORITIES, 'medium'),
    projectId: asString(raw.projectId),
    assigneeUid: asString(raw.assigneeUid),
    dueDate: typeof raw.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.dueDate) ? raw.dueDate : '',
    tags: Array.isArray(raw.tags) ? raw.tags.filter((tag): tag is string => typeof tag === 'string') : [],
    notes: asString(raw.notes),
    subtasks,
    createdAt: typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now(),
    updatedBy: asString(raw.updatedBy, 'Local Staff'),
    recurrence: oneOf(raw.recurrence, RECURRENCES, 'none'),
    audience: oneOf(raw.audience, AUDIENCES, 'staff'),
    createdByUid: asString(raw.createdByUid),
  };
}

export function sanitizeProject(input: unknown): Project | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;
  if (typeof raw.id !== 'string' || !raw.id || typeof raw.name !== 'string' || !raw.name.trim()) return null;
  return {
    id: raw.id,
    name: raw.name.trim(),
    color: safeCssColor(raw.color),
  };
}

export function sanitizeMember(input: unknown): Member | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;
  if (typeof raw.uid !== 'string' || !raw.uid || typeof raw.name !== 'string' || !raw.name.trim()) return null;
  return {
    uid: raw.uid,
    name: raw.name.trim(),
    email: asString(raw.email),
    photoURL: asString(raw.photoURL),
    role: oneOf(raw.role, ROLES, 'teacher'),
  };
}

export function sanitizeWorkspaceImport(data: unknown): { projects: Project[]; members: Member[]; tasks: Task[] } {
  const raw = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  const projects = Array.isArray(raw.projects) ? raw.projects.flatMap((item) => {
    const project = sanitizeProject(item);
    return project ? [project] : [];
  }) : [];
  const members = Array.isArray(raw.members) ? raw.members.flatMap((item) => {
    const member = sanitizeMember(item);
    return member ? [member] : [];
  }) : [];
  const tasks = Array.isArray(raw.tasks) ? raw.tasks.flatMap((item) => {
    const task = sanitizeTask(item);
    return task ? [task] : [];
  }) : [];
  return { projects, members, tasks };
}

const PII_PATTERNS = [
  /\b\d{3}-\d{2}-\d{4}\b/,
  /student\s*id/i,
  /\bdob\b/i,
  /date of birth/i,
  /social security/i,
];

/** A warning hint for free text. It does not store or send the match anywhere. */
export function containsLikelyStudentPii(text: string): boolean {
  return PII_PATTERNS.some((pattern) => pattern.test(text));
}
