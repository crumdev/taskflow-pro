import { formatDueDate } from '../domain/dates';
import { escapeHTML, safeCssColor } from '../domain/escape';
import type { BriefingGroup } from '../domain/print';
import type { ListGroupBy, Member, Priority, Project, Task, TaskGroup, TaskStatus } from '../domain/types';
import { subtaskProgress } from '../domain/tasks';

const PRIORITY_LABEL: Record<Priority, string> = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const PRIORITY_CLASS: Record<Priority, string> = {
  urgent: 'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950 dark:text-rose-100 dark:border-rose-700',
  high: 'bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-950 dark:text-amber-100 dark:border-amber-700',
  medium: 'bg-sky-100 text-sky-950 border-sky-300 dark:bg-sky-950 dark:text-sky-100 dark:border-sky-700',
  low: 'bg-slate-200 text-slate-900 border-slate-300 dark:bg-slate-800 dark:text-slate-100 dark:border-slate-600',
};

const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'To Do',
  inprogress: 'In Progress',
  done: 'Done',
};

const STATUS_DOT: Record<TaskStatus, string> = {
  todo: 'bg-slate-500',
  inprogress: 'bg-indigo-600',
  done: 'bg-emerald-600',
};

function dueText(iso: string, todayISO: string): { text: string; overdue: boolean } | null {
  const info = formatDueDate(iso, todayISO);
  if (!info) return null;
  if (info.kind === 'today') return { text: 'Today', overdue: false };
  const [year, month, day] = info.iso.split('-').map(Number);
  const text = new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return { text, overdue: info.kind === 'overdue' };
}

function groupHeading(group: TaskGroup): string {
  if (group.key === 'todo' || group.key === 'inprogress' || group.key === 'done') return STATUS_LABEL[group.key];
  if (group.key === '__none__') return 'No Department';
  if (group.key === '__unassigned__') return 'Unassigned';
  return group.label;
}

export function renderProjectNav(projects: Project[], tasks: Task[], activeId: string, canDelete: boolean): string {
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
        ${canDelete ? `<button type="button" data-action="delete-project" data-project-id="${escapeHTML(project.id)}" aria-label="Delete department" class="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl text-slate-800 hover:text-rose-800 dark:text-slate-100 dark:hover:text-rose-200">×</button>` : ''}
      </div>`;
  }).join('');
}

export function renderAccessRequests(members: Member[]): string {
  const pending = members.filter((member) => member.status === 'pending');
  if (pending.length === 0) return '<p class="px-2 text-xs text-slate-700 dark:text-slate-200">No pending requests.</p>';
  return pending.map((member) => {
    const label = member.email.split('@')[0] || member.name;
    return `
      <div class="rounded-xl border border-slate-300 px-2 py-2 dark:border-slate-600">
        <p class="text-sm font-semibold text-slate-900 dark:text-slate-50">${escapeHTML(member.name)}</p>
        <p class="text-xs text-slate-700 dark:text-slate-200">${escapeHTML(member.email)}</p>
        <div class="mt-2 flex flex-wrap gap-2">
          <button type="button" data-action="approve-faculty" data-member-uid="${escapeHTML(member.uid)}" class="min-h-11 rounded-xl bg-indigo-700 px-3 text-xs font-semibold text-white">Approve ${escapeHTML(label)} as Faculty</button>
          <button type="button" data-action="approve-admin" data-member-uid="${escapeHTML(member.uid)}" class="min-h-11 rounded-xl border border-slate-400 px-3 text-xs font-semibold">Approve ${escapeHTML(label)} as Admin</button>
          <button type="button" data-action="deny-access" data-member-uid="${escapeHTML(member.uid)}" class="min-h-11 rounded-xl border border-rose-700 px-3 text-xs font-semibold text-rose-800 dark:text-rose-200">Deny ${escapeHTML(label)}</button>
        </div>
      </div>`;
  }).join('');
}

export function renderStaffRoles(members: Member[], lastAdminUid: string | null): string {
  return members.map((member) => {
    const selectId = `role-select-${member.uid}`;
    const locked = lastAdminUid === member.uid;
    return `
      <div class="rounded-xl border border-slate-300 px-2 py-2 dark:border-slate-600">
        <label for="${escapeHTML(selectId)}" class="block text-xs font-semibold text-slate-800 dark:text-slate-100">Role for ${escapeHTML(member.name)}</label>
        <select id="${escapeHTML(selectId)}" data-role-member="${escapeHTML(member.uid)}" class="mt-1 min-h-11 w-full rounded-xl border border-slate-400 bg-white px-2 text-sm dark:bg-surface-950" ${locked ? 'aria-describedby="staff-roles-status"' : ''}>
          <option value="admin" ${member.role === 'admin' ? 'selected' : ''}>Admin</option>
          <option value="faculty" ${member.role === 'faculty' ? 'selected' : ''}>Faculty</option>
        </select>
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

export function renderBoard(tasks: Task[], projects: Project[], members: Member[], todayISO: string): string {
  const columns: TaskStatus[] = ['todo', 'inprogress', 'done'];
  return `<div class="grid grid-cols-1 md:grid-cols-3 gap-4 pb-8">
    ${columns.map((status) => {
      const columnTasks = tasks.filter((task) => (task.status || 'todo') === status);
      const label = STATUS_LABEL[status];
      return `<section data-column="${status}" aria-label="${escapeHTML(label)}" class="rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-surface-900 p-3 min-h-[280px]">
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-xs font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full ${STATUS_DOT[status]}"></span>${escapeHTML(label)}
          </h2>
          <span class="text-xs font-bold text-slate-800 dark:text-slate-100">${columnTasks.length}</span>
        </div>
        <div class="space-y-2">
          ${columnTasks.map((task) => renderCard(task, projects, members, todayISO)).join('') || '<p class="text-sm text-slate-700 dark:text-slate-200 py-6 text-center">Drop tasks here</p>'}
        </div>
      </section>`;
    }).join('')}
  </div>`;
}

function renderCard(task: Task, projects: Project[], members: Member[], todayISO: string): string {
  const project = projects.find((item) => item.id === task.projectId);
  const assignee = members.find((item) => item.uid === task.assigneeUid);
  const due = dueText(task.dueDate, todayISO);
  const progress = subtaskProgress(task.subtasks);
  const priority = PRIORITY_LABEL[task.priority] || PRIORITY_LABEL.medium;
  return `<article draggable="true" data-task-id="${escapeHTML(task.id)}" class="rounded-2xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-surface-950 p-3 space-y-2">
    <div class="flex items-start gap-2">
      <button type="button" data-action="toggle-task" aria-label="Toggle task" aria-pressed="${task.status === 'done'}" class="mt-2 min-h-11 min-w-11 rounded-full border border-slate-500 text-slate-900 dark:text-slate-100">${task.status === 'done' ? '✓' : ''}</button>
      ${taskTitleButton(task)}
    </div>
    <div class="flex flex-wrap gap-1.5 text-xs">
      ${project ? `<span class="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-2 py-1"><span class="w-2 h-2 rounded-full" style="background-color:${safeCssColor(project.color)}"></span>${escapeHTML(project.name)}</span>` : ''}
      <span class="rounded-lg border px-2 py-1 font-semibold ${PRIORITY_CLASS[task.priority] || PRIORITY_CLASS.medium}">${escapeHTML(priority)}</span>
    </div>
    <div class="flex items-center justify-between text-xs text-slate-800 dark:text-slate-100">
      <span>${due ? `<span class="${due.overdue && task.status !== 'done' ? 'text-rose-800 dark:text-rose-200 font-semibold' : ''}">${escapeHTML(due.text)}</span>` : ''}${progress.total ? ` ${progress.done}/${progress.total}` : ''}</span>
      ${assignee ? `<span title="${escapeHTML(assignee.name)}">${escapeHTML(assignee.name.split(' ')[0] || assignee.name)}</span>` : ''}
    </div>
  </article>`;
}

export function renderList(groups: TaskGroup[], projects: Project[], members: Member[], todayISO: string, groupBy: ListGroupBy): string {
  const visible = groups.filter((group) => group.items.length > 0);
  if (visible.length === 0) {
    return '<p class="py-16 text-center text-sm text-slate-800 dark:text-slate-100">No tasks match your current filter.</p>';
  }
  return `<div class="space-y-4 pb-8">${visible.map((group) => `
    <section class="rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-surface-950 overflow-hidden">
      <h2 data-group-label class="px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800">${escapeHTML(groupHeading(group))}</h2>
      <div>${group.items.map((task) => {
        const project = projects.find((item) => item.id === task.projectId);
        const assignee = members.find((item) => item.uid === task.assigneeUid);
        const due = dueText(task.dueDate, todayISO);
        const priority = PRIORITY_LABEL[task.priority] || PRIORITY_LABEL.medium;
        return `<div data-task-row data-task-id="${escapeHTML(task.id)}" class="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-t border-slate-200 dark:border-slate-800">
          <div class="flex items-center gap-2 min-w-0">
            <button type="button" data-action="toggle-task" aria-label="Toggle task" class="min-h-11 min-w-11 rounded-full border border-slate-500">${task.status === 'done' ? '✓' : ''}</button>
            ${taskTitleButton(task)}
          </div>
          <div class="flex items-center gap-2 text-xs text-slate-800 dark:text-slate-100">
            ${groupBy !== 'project' && project ? `<span>${escapeHTML(project.name)}</span>` : ''}
            <span class="rounded-lg border px-2 py-1 font-semibold ${PRIORITY_CLASS[task.priority] || PRIORITY_CLASS.medium}">${escapeHTML(priority)}</span>
            ${due ? `<span>${escapeHTML(due.text)}</span>` : ''}
            ${assignee ? `<span>${escapeHTML(assignee.name.split(' ')[0] || assignee.name)}</span>` : ''}
          </div>
        </div>`;
      }).join('')}</div>
    </section>`).join('')}</div>`;
}

export function renderSubtasks(task: Task): string {
  return task.subtasks.map((subtask) => `
    <div class="flex items-center gap-2">
      <button type="button" role="checkbox" aria-checked="${subtask.done ? 'true' : 'false'}" aria-label="${escapeHTML(subtask.title)}" data-action="toggle-subtask" data-subtask-id="${escapeHTML(subtask.id)}" class="min-h-11 min-w-11 rounded-lg border border-slate-500 text-slate-900 dark:text-slate-100">${subtask.done ? '✓' : ''}</button>
      <span class="flex-1 text-sm text-slate-900 dark:text-slate-50 ${subtask.done ? 'line-through' : ''}">${escapeHTML(subtask.title)}</span>
      <button type="button" data-action="delete-subtask" data-subtask-id="${escapeHTML(subtask.id)}" aria-label="${escapeHTML(`Delete subtask ${subtask.title}`)}" class="min-h-11 min-w-11 rounded-xl text-rose-800 dark:text-rose-200">×</button>
    </div>`).join('');
}

export function renderPrintBriefing(groups: BriefingGroup[], viewTitle: string, printDate: string): string {
  const body = groups.length === 0
    ? '<p>No tasks match the current filter.</p>'
    : groups.map((group) => `
        <section class="print-group">
          <h2>${escapeHTML(group.label)}</h2>
          <table>
            <thead>
              <tr><th>Title</th><th>Assignee</th><th>Due date</th><th>Status</th></tr>
            </thead>
            <tbody>
              ${group.rows.map((row) => `<tr>
                <td>${escapeHTML(row.title)}</td>
                <td>${escapeHTML(row.assignee)}</td>
                <td>${escapeHTML(row.dueDate)}</td>
                <td>${escapeHTML(row.status)}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </section>`).join('');
  return `
    <header>
      <h1>TaskFlow staff briefing</h1>
      <p id="print-briefing-date">Printed ${escapeHTML(printDate)}</p>
      <p>${escapeHTML(viewTitle)}</p>
    </header>
    ${body}`;
}

export function renderArchivedList(tasks: Task[], canDelete: boolean): string {
  if (tasks.length === 0) {
    return '<p class="py-16 text-center text-sm text-slate-800 dark:text-slate-100">No archived tasks.</p>';
  }
  return `<div id="archived-list" class="space-y-2 pb-8">${tasks.map((task) => `
    <div data-task-row data-task-id="${escapeHTML(task.id)}" class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-300 bg-white px-4 py-2 dark:border-slate-700 dark:bg-surface-950">
      ${taskTitleButton(task)}
      <div class="flex flex-wrap gap-2">
        <button type="button" data-action="restore-task" data-task-id="${escapeHTML(task.id)}" class="min-h-11 rounded-xl border border-slate-400 px-3 text-sm font-semibold">Restore ${escapeHTML(task.title)}</button>
        ${canDelete ? `<button type="button" data-action="delete-archived-task" data-task-id="${escapeHTML(task.id)}" class="min-h-11 rounded-xl border border-rose-700 px-3 text-sm font-semibold text-rose-800 dark:text-rose-200">Delete ${escapeHTML(task.title)}</button>` : ''}
      </div>
    </div>`).join('')}</div>`;
}

export function renderHeaderAuth(name: string, roleLabel: string, firebaseReady = false): string {
  if (!name) {
    if (firebaseReady) {
      return '<button type="button" data-action="google-sign-in" class="min-h-11 whitespace-nowrap rounded-xl px-3 text-sm font-semibold text-slate-900 dark:text-slate-50 border border-slate-400">Sign in with Google</button>';
    }
    return '<button type="button" data-action="open-sync" class="min-h-11 whitespace-nowrap rounded-xl px-3 text-sm font-semibold text-slate-900 dark:text-slate-50 border border-slate-400">Sign in</button>';
  }
  return `<div class="flex items-center gap-2">
    <span class="text-sm font-semibold text-slate-900 dark:text-slate-50 max-w-[10rem] truncate">${escapeHTML(name)}</span>
    <span class="text-xs font-bold uppercase text-slate-800 dark:text-slate-100">${escapeHTML(roleLabel)}</span>
    <button type="button" data-action="sign-out" class="min-h-11 rounded-xl px-3 text-sm font-semibold text-slate-900 dark:text-slate-50">Sign out</button>
  </div>`;
}
