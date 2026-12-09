import { formatDueDate } from '../domain/dates';
import { escapeHTML, safeCssColor } from '../domain/escape';
import type { ListGroupBy, Member, Priority, Project, Task, TaskGroup, TaskStatus } from '../domain/types';
import { subtaskProgress } from '../domain/tasks';

type Translate = (key: string, vars?: Record<string, string | number>) => string;

const PRIORITY_CLASS: Record<Priority, string> = {
  urgent: 'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950 dark:text-rose-100 dark:border-rose-700',
  high: 'bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-950 dark:text-amber-100 dark:border-amber-700',
  medium: 'bg-sky-100 text-sky-950 border-sky-300 dark:bg-sky-950 dark:text-sky-100 dark:border-sky-700',
  low: 'bg-slate-200 text-slate-900 border-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-600',
};

const STATUS_DOT: Record<TaskStatus, string> = {
  todo: 'bg-slate-500',
  inprogress: 'bg-indigo-600',
  done: 'bg-emerald-600',
};

function dueText(iso: string, todayISO: string, locale: 'en' | 'es', t: Translate): { text: string; overdue: boolean } | null {
  const info = formatDueDate(iso, todayISO);
  if (!info) return null;
  if (info.kind === 'today') return { text: t('due.today'), overdue: false };
  const [year, month, day] = info.iso.split('-').map(Number);
  const text = new Date(year, month - 1, day).toLocaleDateString(locale === 'es' ? 'es' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
  return { text, overdue: info.kind === 'overdue' };
}

function groupHeading(group: TaskGroup, t: Translate): string {
  if (group.key === 'todo') return t('status.todo');
  if (group.key === 'inprogress') return t('status.inprogress');
  if (group.key === 'done') return t('status.done');
  if (group.key === '__none__') return t('field.noDepartment');
  if (group.key === '__unassigned__') return t('field.unassigned');
  return group.label;
}

export function renderProjectNav(projects: Project[], tasks: Task[], activeId: string, canDelete: boolean, t: Translate): string {
  return projects.map((project) => {
    const open = tasks.filter((task) => task.projectId === project.id && task.status !== 'done').length;
    const pressed = activeId === project.id;
    return `
      <div data-project-id="${escapeHTML(project.id)}" class="flex items-center gap-1">
        <button type="button" data-action="select-filter" data-filter-type="project" data-filter-value="${escapeHTML(project.id)}"
          class="min-h-11 flex-1 flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium ${pressed ? 'bg-indigo-100 text-indigo-950 dark:bg-indigo-950 dark:text-indigo-100' : 'text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800'}"
          aria-pressed="${pressed}">
          <span class="flex items-center gap-2 min-w-0">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${safeCssColor(project.color)}"></span>
            <span class="truncate">${escapeHTML(project.name)}</span>
          </span>
          <span class="text-xs font-semibold text-slate-700 dark:text-slate-200">${open}</span>
        </button>
        ${canDelete ? `<button type="button" data-action="delete-project" data-project-id="${escapeHTML(project.id)}" aria-label="${escapeHTML(t('action.deleteDepartment'))}" class="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl text-slate-800 hover:text-rose-800 dark:text-slate-100 dark:hover:text-rose-200">×</button>` : ''}
      </div>`;
  }).join('');
}

export function renderStaffList(members: Member[], tasks: Task[], activeUid: string): string {
  return members.map((member) => {
    const open = tasks.filter((task) => task.assigneeUid === member.uid && task.status !== 'done').length;
    const pressed = activeUid === member.uid;
    return `
      <button type="button" data-action="select-filter" data-filter-type="assignee" data-filter-value="${escapeHTML(member.uid)}"
        class="min-h-11 w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm ${pressed ? 'bg-indigo-100 text-indigo-950 dark:bg-indigo-950 dark:text-indigo-100' : 'text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800'}"
        aria-pressed="${pressed}">
        <span class="truncate">${escapeHTML(member.name)}</span>
        <span class="text-xs font-semibold text-slate-700 dark:text-slate-200">${open}</span>
      </button>`;
  }).join('');
}

export function renderSelectOptions(items: { value: string; label: string }[], selected: string): string {
  return items.map((item) => `<option value="${escapeHTML(item.value)}" ${item.value === selected ? 'selected' : ''}>${escapeHTML(item.label)}</option>`).join('');
}

function taskTitleButton(task: Task): string {
  return `<button type="button" data-action="open-task" data-task-title="${escapeHTML(task.title)}" class="text-left text-sm font-semibold min-h-11 ${task.status === 'done' ? 'line-through text-slate-600 dark:text-slate-300' : 'text-slate-900 dark:text-slate-50'}">${escapeHTML(task.title)}</button>`;
}

export function renderBoard(tasks: Task[], projects: Project[], members: Member[], todayISO: string, locale: 'en' | 'es', t: Translate): string {
  const columns: TaskStatus[] = ['todo', 'inprogress', 'done'];
  return `<div class="grid grid-cols-1 md:grid-cols-3 gap-4 pb-8">
    ${columns.map((status) => {
      const columnTasks = tasks.filter((task) => (task.status || 'todo') === status);
      const label = t(status === 'todo' ? 'status.todo' : status === 'inprogress' ? 'status.inprogress' : 'status.done');
      return `<section data-column="${status}" aria-label="${escapeHTML(label)}" class="rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-surface-900 p-3 min-h-[280px]">
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-xs font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full ${STATUS_DOT[status]}"></span>${escapeHTML(label)}
          </h2>
          <span class="text-xs font-bold text-slate-800 dark:text-slate-100">${columnTasks.length}</span>
        </div>
        <div class="space-y-2">
          ${columnTasks.map((task) => renderCard(task, projects, members, todayISO, locale, t)).join('') || `<p class="text-sm text-slate-700 dark:text-slate-200 py-6 text-center">${escapeHTML(t('empty.drop'))}</p>`}
        </div>
      </section>`;
    }).join('')}
  </div>`;
}

function renderCard(task: Task, projects: Project[], members: Member[], todayISO: string, locale: 'en' | 'es', t: Translate): string {
  const project = projects.find((item) => item.id === task.projectId);
  const assignee = members.find((item) => item.uid === task.assigneeUid);
  const due = dueText(task.dueDate, todayISO, locale, t);
  const progress = subtaskProgress(task.subtasks);
  return `<article draggable="true" data-task-id="${escapeHTML(task.id)}" class="rounded-2xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-surface-950 p-3 space-y-2">
    <div class="flex items-start gap-2">
      <button type="button" data-action="toggle-task" aria-label="${escapeHTML(t('action.toggleTask'))}" aria-pressed="${task.status === 'done'}" class="mt-2 min-h-11 min-w-11 rounded-full border border-slate-500 text-slate-900 dark:text-slate-100">${task.status === 'done' ? '✓' : ''}</button>
      ${taskTitleButton(task)}
    </div>
    <div class="flex flex-wrap gap-1.5 text-xs">
      ${project ? `<span class="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-2 py-1"><span class="w-2 h-2 rounded-full" style="background-color:${safeCssColor(project.color)}"></span>${escapeHTML(project.name)}</span>` : ''}
      <span class="rounded-lg border px-2 py-1 font-semibold ${PRIORITY_CLASS[task.priority] || PRIORITY_CLASS.medium}">${escapeHTML(t(`priority.${task.priority}`))}</span>
    </div>
    <div class="flex items-center justify-between text-xs text-slate-800 dark:text-slate-100">
      <span>${due ? `<span class="${due.overdue && task.status !== 'done' ? 'text-rose-800 dark:text-rose-200 font-semibold' : ''}">${escapeHTML(due.text)}</span>` : ''}${progress.total ? ` ${progress.done}/${progress.total}` : ''}</span>
      ${assignee ? `<span title="${escapeHTML(assignee.name)}">${escapeHTML(assignee.name.split(' ')[0] || assignee.name)}</span>` : ''}
    </div>
  </article>`;
}

export function renderList(groups: TaskGroup[], projects: Project[], members: Member[], todayISO: string, locale: 'en' | 'es', groupBy: ListGroupBy, t: Translate): string {
  const visible = groups.filter((group) => group.items.length > 0);
  if (visible.length === 0) {
    return `<p class="py-16 text-center text-sm text-slate-800 dark:text-slate-100">${escapeHTML(t('empty.list'))}</p>`;
  }
  return `<div class="space-y-4 pb-8">${visible.map((group) => `
    <section class="rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-950 overflow-hidden">
      <h2 data-group-label class="px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800">${escapeHTML(groupHeading(group, t))}</h2>
      <div>${group.items.map((task) => {
        const project = projects.find((item) => item.id === task.projectId);
        const assignee = members.find((item) => item.uid === task.assigneeUid);
        const due = dueText(task.dueDate, todayISO, locale, t);
        return `<div data-task-row data-task-id="${escapeHTML(task.id)}" class="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-t border-slate-200 dark:border-slate-800">
          <div class="flex items-center gap-2 min-w-0">
            <button type="button" data-action="toggle-task" aria-label="${escapeHTML(t('action.toggleTask'))}" class="min-h-11 min-w-11 rounded-full border border-slate-500">${task.status === 'done' ? '✓' : ''}</button>
            ${taskTitleButton(task)}
          </div>
          <div class="flex items-center gap-2 text-xs text-slate-800 dark:text-slate-100">
            ${groupBy !== 'project' && project ? `<span>${escapeHTML(project.name)}</span>` : ''}
            <span class="rounded-lg border px-2 py-1 font-semibold ${PRIORITY_CLASS[task.priority] || PRIORITY_CLASS.medium}">${escapeHTML(t(`priority.${task.priority}`))}</span>
            ${due ? `<span>${escapeHTML(due.text)}</span>` : ''}
            ${assignee ? `<span>${escapeHTML(assignee.name.split(' ')[0] || assignee.name)}</span>` : ''}
          </div>
        </div>`;
      }).join('')}</div>
    </section>`).join('')}</div>`;
}

export function renderSubtasks(task: Task, t: Translate): string {
  return task.subtasks.map((subtask) => `
    <div class="flex items-center gap-2">
      <button type="button" role="checkbox" aria-checked="${subtask.done ? 'true' : 'false'}" aria-label="${escapeHTML(subtask.title)}" data-action="toggle-subtask" data-subtask-id="${escapeHTML(subtask.id)}" class="min-h-11 min-w-11 rounded-lg border border-slate-500 text-slate-900 dark:text-slate-100">${subtask.done ? '✓' : ''}</button>
      <span class="flex-1 text-sm text-slate-900 dark:text-slate-50 ${subtask.done ? 'line-through' : ''}">${escapeHTML(subtask.title)}</span>
      <button type="button" data-action="delete-subtask" data-subtask-id="${escapeHTML(subtask.id)}" aria-label="${escapeHTML(t('subtask.delete', { title: subtask.title }))}" class="min-h-11 min-w-11 rounded-xl text-rose-800 dark:text-rose-200">×</button>
    </div>`).join('');
}

export function renderHeaderAuth(name: string, roleLabel: string, t: Translate): string {
  if (!name) {
    return `<button type="button" data-action="open-sync" class="min-h-11 rounded-xl px-3 text-sm font-semibold text-slate-900 dark:text-slate-50 border border-slate-400">${escapeHTML(t('action.signIn'))}</button>`;
  }
  return `<div class="flex items-center gap-2">
    <span class="text-sm font-semibold text-slate-900 dark:text-slate-50 max-w-[10rem] truncate">${escapeHTML(name)}</span>
    <span class="text-xs font-bold uppercase text-slate-800 dark:text-slate-100">${escapeHTML(roleLabel)}</span>
    <button type="button" data-action="sign-out" class="min-h-11 rounded-xl px-3 text-sm font-semibold text-slate-900 dark:text-slate-50">${escapeHTML(t('action.signOut'))}</button>
  </div>`;
}

export { PRIORITY_CLASS };
