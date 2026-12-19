import { membershipStatus, nextMembershipOnSignIn, reRequestAccess } from './domain/access';
import { archiveTask, bulkArchiveDoneTasks, doneTasksForBulkArchive, isArchived, permanentlyDeleteTask, restoreTask } from './domain/archive';
import { calendarExportForTask } from './domain/calendar';
import { getTodayISO } from './domain/dates';
import { escapeHTML } from './domain/escape';
import { getFilteredTasks, groupTasks, sortTasks } from './domain/filter';
import { briefingRows, formatPrintDate } from './domain/print';
import { spawnNextOccurrence } from './domain/recurrence';
import { LAST_ADMIN_MESSAGE, applyRoleChange, isLastAdmin } from './domain/role-change';
import { canArchiveTask, canCreateDepartment, canDeleteDepartment, canDeleteTask, canEditTasks, canManageRoles, canResetWorkspace, effectiveRole, normalizeRole } from './domain/roles';
import { firestoreRulesForDomain } from './domain/rules';
import { sanitizeMember, sanitizeProject, sanitizeTask, sanitizeWorkspaceImport } from './domain/sanitize';
import { createSeed } from './domain/seed';
import { STORAGE_KEYS, createSafeStorage, type KeyValueStore } from './domain/storage';
import { detachDepartment, subtaskProgress } from './domain/tasks';
import { serviceWorkerHref } from './sw/register';
import type { ListGroupBy, ListSortBy, Member, Priority, Project, Recurrence, Role, Task, TaskStatus } from './domain/types';
import {
  connectFirebase,
  configUsesEmulator,
  emailAllowed,
  normalizeDomain,
  roleForNewMember,
  sampleFirebaseConfig,
  type CloudHandles,
  type FirebaseConfig,
} from './firebase/client';
import {
  DEFAULT_WORKSPACE_ID,
  parseFirebaseConfig,
  resolveFirebaseConfig,
  resolveWorkspaceId,
  type FirebaseConfigSource,
} from './firebase/config';
import { renderAccessRequests, renderArchivedList, renderBoard, renderHeaderAuth, renderList, renderPrintBriefing, renderProjectNav, renderSelectOptions, renderStaffList, renderStaffRoles, renderSubtasks } from './ui/render';

const PROJECT_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#f43f5e', '#0ea5e9', '#8b5cf6'];

interface CurrentUser {
  uid: string;
  name: string;
  email: string;
  photoURL: string;
  role: Role;
  isPreview: boolean;
}

const storage = createSafeStorage(browserStore());
let clock = Date.now();
let draggedTaskId = '';
let cloud: CloudHandles | null = null;
let unsubscribers: Array<() => void> = [];

const state = {
  tasks: [] as Task[],
  projects: [] as Project[],
  members: [] as Member[],
  filterType: 'smart' as 'smart' | 'project' | 'assignee',
  filterValue: 'all',
  searchQuery: '',
  viewMode: 'board' as 'board' | 'list',
  listGroupBy: 'status' as ListGroupBy,
  listSortBy: 'created' as ListSortBy,
  activeDrawerTaskId: null as string | null,
  selectedColor: PROJECT_COLORS[0],
  onboardingDismissed: false,
  allowedDomain: '',
  workspaceId: DEFAULT_WORKSPACE_ID,
  currentUser: null as CurrentUser | null,
  membership: 'approved' as 'pending' | 'approved' | 'denied',
  autoApproveDomain: false,
  trustedDomain: '',
  firebaseReady: false,
  cloudConnected: false,
  unauthorizedDomain: false,
  configSource: 'none' as FirebaseConfigSource,
};

function browserStore(): KeyValueStore | null {
  try {
    const probe = window.localStorage;
    probe.getItem(STORAGE_KEYS.THEME);
    return probe;
  } catch {
    return null;
  }
}

function nowMs(): number {
  clock = Math.max(Date.now(), clock + 1);
  return clock;
}

function generateId(prefix: string): string {
  return `${prefix}_${nowMs().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function role(): Role {
  return effectiveRole(state.currentUser?.role);
}

function $(id: string): HTMLElement | null {
  return document.getElementById(id);
}

function persist(): void {
  storage.set(STORAGE_KEYS.TASKS, JSON.stringify(state.tasks));
  storage.set(STORAGE_KEYS.PROJECTS, JSON.stringify(state.projects));
  storage.set(STORAGE_KEYS.MEMBERS, JSON.stringify(state.members));
}

function loadLocal(): void {
  state.allowedDomain = storage.get(STORAGE_KEYS.ALLOWED_DOMAIN, '') || '';
  state.workspaceId = resolveWorkspaceId(storage.get(STORAGE_KEYS.WORKSPACE_ID, DEFAULT_WORKSPACE_ID));
  state.onboardingDismissed = storage.get(STORAGE_KEYS.ONBOARDING, '') === '1';
  const savedView = storage.get(STORAGE_KEYS.VIEW_MODE, 'board');
  state.viewMode = savedView === 'list' ? 'list' : 'board';
  try {
    const projects = JSON.parse(storage.get(STORAGE_KEYS.PROJECTS, 'null') || 'null');
    const members = JSON.parse(storage.get(STORAGE_KEYS.MEMBERS, 'null') || 'null');
    const tasks = JSON.parse(storage.get(STORAGE_KEYS.TASKS, 'null') || 'null');
    const cleanProjects = Array.isArray(projects) ? projects.flatMap((item) => {
      const project = sanitizeProject(item);
      return project ? [project] : [];
    }) : [];
    if (cleanProjects.length > 0) {
      state.projects = cleanProjects;
      state.members = Array.isArray(members) ? members.flatMap((item) => {
        const member = sanitizeMember(item);
        return member ? [member] : [];
      }) : [];
      state.tasks = Array.isArray(tasks) ? tasks.flatMap((item) => {
        const task = sanitizeTask(item);
        return task ? [task] : [];
      }) : [];
      return;
    }
  } catch (error) {
    console.warn('Saved workspace could not be read. Loading the sample school.', error);
  }
  const seed = createSeed(getTodayISO());
  state.projects = seed.projects;
  state.members = seed.members;
  state.tasks = seed.tasks;
  persist();
}

function initTheme(): void {
  const saved = storage.get(STORAGE_KEYS.THEME, null);
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const dark = saved ? saved === 'dark' : prefersDark;
  document.documentElement.classList.toggle('dark', dark);
}

function showToast(message: string): void {
  const container = $('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = 'rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white';
  toast.textContent = message;
  container.appendChild(toast);
  window.setTimeout(() => toast.remove(), 3200);
}

function openModal(id: string): void {
  const modal = $(id);
  if (!modal) return;
  modal.removeAttribute('hidden');
  const focusable = modal.querySelector<HTMLElement>('input, select, textarea, button');
  focusable?.focus();
}

function closeModal(id: string): void {
  $(id)?.setAttribute('hidden', '');
}

function setSidebar(open: boolean): void {
  $('sidebar')?.classList.toggle('is-open', open);
  $('sidebar-backdrop')?.classList.toggle('hidden', !open);
}

function viewTitle(): string {
  if (state.filterType === 'smart') {
    const labels: Record<string, string> = {
      my: 'My Assigned Tasks',
      all: 'All School Tasks',
      today: 'Due Today',
      upcoming: 'Upcoming Tasks',
      high: 'High & Urgent Priority',
      archived: 'Archived Tasks',
    };
    return labels[state.filterValue] || 'All School Tasks';
  }
  if (state.filterType === 'project') {
    return state.projects.find((project) => project.id === state.filterValue)?.name || 'Department';
  }
  const member = state.members.find((item) => item.uid === state.filterValue);
  return member ? `${member.name}'s Tasks` : 'Staff Directory';
}

function filteredTasks(): Task[] {
  return getFilteredTasks({
    tasks: state.tasks,
    projects: state.projects,
    members: state.members,
    filterType: state.filterType,
    filterValue: state.filterValue,
    searchQuery: state.searchQuery,
    currentUserUid: state.currentUser?.uid ?? null,
    todayISO: getTodayISO(),
  });
}

function applyAccess(): void {
  document.documentElement.lang = 'en';
  document.querySelectorAll<HTMLElement>('[data-requires]').forEach((element) => {
    const need = element.dataset.requires;
    const allowed = need === 'admin' ? canResetWorkspace(role()) : need === 'staff' ? canEditTasks(role()) : true;
    element.toggleAttribute('hidden', !allowed);
  });
}

function updateSyncIndicators(): void {
  const previewSelect = document.getElementById('preview-staff-select') as HTMLSelectElement | null;
  const domainCard = $('auth-domain-helper-card');
  const domainTitle = $('auth-domain-helper-title');
  const topLabel = $('topbar-sync-label');
  const sideTitle = $('sidebar-sync-title');
  const sideSub = $('sidebar-sync-subtitle');
  const heading = $('modal-status-heading');
  const desc = $('modal-status-desc');
  const userRow = $('modal-user-id-row');
  const userVal = $('modal-user-id-val');
  const pushBtn = $('push-local-cloud-btn');
  const host = $('detected-origin-host');
  const rules = $('firestore-rules-code');
  if (host) host.textContent = window.location.hostname || 'localhost';
  if (state.cloudConnected) {
    if (topLabel) topLabel.textContent = 'Cloud Synced';
    if (sideTitle) sideTitle.textContent = state.workspaceId;
    if (sideSub) sideSub.textContent = 'Cloud Synced';
    if (heading) heading.textContent = 'Cloud Synced';
    if (desc) desc.textContent = `Tasks in "${state.workspaceId}" are syncing.`;
  } else if (state.firebaseReady) {
    if (topLabel) topLabel.textContent = 'Ready to Sign In';
    if (sideTitle) sideTitle.textContent = 'Ready to Sign In';
    if (sideSub) sideSub.textContent = 'Click Sign in with Google';
    if (heading) heading.textContent = 'Ready to Sign In';
    if (desc) desc.textContent = 'Sign in with Google to share this board. A pasted config is only needed to override this host.';
  } else {
    if (topLabel) topLabel.textContent = 'Demo Mode';
    if (sideTitle) sideTitle.textContent = 'Local Demo Mode';
    if (sideSub) sideSub.textContent = 'Click to set up Google sign-in';
    if (heading) heading.textContent = 'Local Demo Mode';
    if (desc) desc.textContent = 'Running on this computer. Paste your school Firebase config below when you are ready to share.';
  }
  const configNote = $('firebase-config-note');
  if (configNote) {
    if (state.configSource === 'init') {
      configNote.textContent = 'This site loaded its Firebase config automatically. Paste a config only if you need to override it.';
    } else if (state.configSource === 'baked') {
      configNote.textContent = 'This build includes a Firebase config. Paste a config only if you need to override it.';
    } else if (state.configSource === 'local') {
      configNote.textContent = 'Using the Firebase config saved in this browser.';
    } else {
      configNote.textContent = 'Paste a Firebase web config to connect Google sign-in on this host.';
    }
  }
  if (userRow && userVal) {
    if (state.currentUser) {
      userRow.classList.remove('hidden');
      userVal.textContent = `${state.currentUser.name} (${state.currentUser.email})`;
    } else {
      userRow.classList.add('hidden');
    }
  }
  pushBtn?.toggleAttribute('hidden', !state.cloudConnected);
  if (previewSelect) {
    const current = previewSelect.value;
    previewSelect.innerHTML = renderSelectOptions(state.members.map((member) => ({ value: member.uid, label: member.name })), current || state.members[0]?.uid || '');
  }
  if (domainCard && domainTitle) {
    domainTitle.textContent = state.unauthorizedDomain ? 'This address is not allowed in Firebase yet' : 'Google sign-in and backup';
  }
  if (rules) rules.textContent = firestoreRulesForDomain(state.allowedDomain || 'yourschool.org');
}

function renderQuickAdd(): void {
  const projectSelect = document.getElementById('quick-add-project') as HTMLSelectElement | null;
  const assigneeSelect = document.getElementById('quick-add-assignee') as HTMLSelectElement | null;
  if (projectSelect) {
    const current = state.filterType === 'project' ? state.filterValue : projectSelect.value;
    projectSelect.innerHTML = renderSelectOptions(state.projects.map((project) => ({ value: project.id, label: project.name })), current);
  }
  if (assigneeSelect) {
    const preferred = assigneeSelect.value || (state.currentUser ? state.currentUser.uid : '');
    assigneeSelect.innerHTML = renderSelectOptions([
      { value: '', label: 'Unassigned' },
      ...state.members.map((member) => ({ value: member.uid, label: member.name })),
    ], preferred);
  }
}

function renderWorkspace(): void {
  const tasks = sortTasks(filteredTasks(), state.listSortBy);
  const title = $('current-view-title');
  const badge = $('current-view-badge');
  if (title) title.textContent = viewTitle();
  if (badge) badge.textContent = `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`;
  const board = state.viewMode === 'board';
  $('list-controls-bar')?.classList.toggle('hidden', board);
  const container = $('workspace-container');
  if (!container) return;
  const archivedView = state.filterType === 'smart' && state.filterValue === 'archived';
  $('archive-done-btn')?.toggleAttribute('hidden', archivedView);
  $('quick-add-form')?.toggleAttribute('hidden', archivedView);
  if (archivedView) {
    container.innerHTML = renderArchivedList(tasks, canDeleteTask(role()));
  } else if (board) {
    container.innerHTML = renderBoard(tasks, state.projects, state.members, getTodayISO());
  } else {
    const groups = groupTasks(tasks, state.listGroupBy, state.projects, state.members);
    container.innerHTML = renderList(groups, state.projects, state.members, getTodayISO(), state.listGroupBy);
  }
  renderPrintBriefingIfNeeded(tasks);
}

function renderPrintBriefingIfNeeded(tasks = sortTasks(filteredTasks(), state.listSortBy)): void {
  const briefing = $('print-briefing');
  if (!briefing) return;
  if (!window.matchMedia('print').matches) {
    briefing.innerHTML = '';
    return;
  }
  briefing.innerHTML = renderPrintBriefing(
    briefingRows({ tasks, projects: state.projects, members: state.members }),
    viewTitle(),
    formatPrintDate(new Date()),
  );
}

function renderAccessGate(): void {
  const gate = $('access-gate');
  const shell = $('app-shell');
  const blocked = Boolean(state.currentUser && !state.currentUser.isPreview && state.membership !== 'approved');
  gate?.toggleAttribute('hidden', !blocked);
  shell?.toggleAttribute('hidden', blocked);
  const heading = $('access-gate-heading');
  const copy = $('access-gate-copy');
  const again = $('access-rerequest-btn');
  if (state.membership === 'denied') {
    if (heading) heading.textContent = 'Your access request was denied';
    if (copy) copy.textContent = 'An admin denied this account. You can request access again, and an admin will review it.';
    again?.removeAttribute('hidden');
  } else {
    if (heading) heading.textContent = 'Waiting for an admin to approve you';
    if (copy) copy.textContent = 'Your sign-in worked. An admin has to approve this account before you can see the staff board.';
    again?.setAttribute('hidden', '');
  }
}

function renderChrome(): void {
  renderAccessGate();
  if (state.currentUser && !state.currentUser.isPreview && state.membership !== 'approved') return;
  applyAccess();
  const counts: Record<string, number> = {
    my: getFilteredTasks({ ...filterBase(), filterType: 'smart', filterValue: 'my', searchQuery: '' }).length,
    all: getFilteredTasks({ ...filterBase(), filterType: 'smart', filterValue: 'all', searchQuery: '' }).length,
    today: getFilteredTasks({ ...filterBase(), filterType: 'smart', filterValue: 'today', searchQuery: '' }).length,
    upcoming: getFilteredTasks({ ...filterBase(), filterType: 'smart', filterValue: 'upcoming', searchQuery: '' }).length,
    high: getFilteredTasks({ ...filterBase(), filterType: 'smart', filterValue: 'high', searchQuery: '' }).length,
    archived: getFilteredTasks({ ...filterBase(), filterType: 'smart', filterValue: 'archived', searchQuery: '' }).length,
  };
  Object.entries(counts).forEach(([key, count]) => {
    const el = $(`count-${key}`);
    if (el) el.textContent = String(count);
  });
  const projectNav = $('projects-nav');
  if (projectNav) {
    projectNav.innerHTML = renderProjectNav(
      state.projects,
      visibleForCounts(),
      state.filterType === 'project' ? state.filterValue : '',
      canDeleteDepartment(role()),
    );
  }
  const approvedMembers = state.members.filter((member) => membershipStatus(member) === 'approved');
  const staff = $('staff-directory-list');
  if (staff) {
    staff.innerHTML = renderStaffList(approvedMembers, visibleForCounts(), state.filterType === 'assignee' ? state.filterValue : '');
  }
  const requests = $('access-requests-list');
  if (requests) requests.innerHTML = renderAccessRequests(state.members);
  const autoToggle = document.getElementById('auto-approve-toggle') as HTMLInputElement | null;
  const trusted = document.getElementById('trusted-domain-input') as HTMLInputElement | null;
  if (autoToggle) autoToggle.checked = state.autoApproveDomain;
  if (trusted && document.activeElement !== trusted) trusted.value = state.trustedDomain;
  const staffBadge = $('staff-count-badge');
  if (staffBadge) staffBadge.textContent = `${approvedMembers.length} staff`;
  const rolesList = $('staff-roles-list');
  const rolesStatus = $('staff-roles-status');
  const lastAdmin = state.members.find((member) => isLastAdmin(state.members, member.uid));
  if (rolesList) {
    rolesList.innerHTML = canManageRoles(role())
      ? renderStaffRoles(approvedMembers, lastAdmin?.uid ?? null)
      : '';
  }
  if (rolesStatus) {
    rolesStatus.textContent = canManageRoles(role()) && lastAdmin
      ? LAST_ADMIN_MESSAGE
      : '';
  }
  const header = $('header-auth-container');
  if (header) {
    const roleLabel = state.currentUser?.role === 'admin' ? 'Admin' : state.currentUser ? 'Faculty' : '';
    header.innerHTML = renderHeaderAuth(state.currentUser?.name || '', roleLabel, state.firebaseReady);
  }
  const banner = $('onboarding-banner');
  banner?.toggleAttribute('hidden', state.onboardingDismissed);
  renderQuickAdd();
  renderWorkspace();
  updateSyncIndicators();
  if (state.activeDrawerTaskId) refreshSubtasks();
}

function filterBase() {
  return {
    tasks: state.tasks,
    projects: state.projects,
    members: state.members,
    filterType: state.filterType,
    filterValue: state.filterValue,
    searchQuery: state.searchQuery,
    currentUserUid: state.currentUser?.uid ?? null,
    todayISO: getTodayISO(),
  };
}

function visibleForCounts(): Task[] {
  return getFilteredTasks({ ...filterBase(), filterType: 'smart', filterValue: 'all', searchQuery: '' });
}

function activeTask(): Task | undefined {
  return state.tasks.find((task) => task.id === state.activeDrawerTaskId);
}

function populateDrawer(task: Task): void {
  const title = document.getElementById('drawer-title') as HTMLInputElement | null;
  const project = document.getElementById('drawer-project') as HTMLSelectElement | null;
  const assignee = document.getElementById('drawer-assignee') as HTMLSelectElement | null;
  const status = document.getElementById('drawer-status') as HTMLSelectElement | null;
  const priority = document.getElementById('drawer-priority') as HTMLSelectElement | null;
  const due = document.getElementById('drawer-due') as HTMLInputElement | null;
  const tags = document.getElementById('drawer-tags') as HTMLInputElement | null;
  const notes = document.getElementById('drawer-notes') as HTMLTextAreaElement | null;
  const recurrence = document.getElementById('drawer-recurrence') as HTMLSelectElement | null;
  if (title) title.value = task.title;
  if (project) {
    project.innerHTML = renderSelectOptions([
      { value: '', label: 'No Department' },
      ...state.projects.map((item) => ({ value: item.id, label: item.name })),
    ], task.projectId || '');
  }
  if (assignee) {
    assignee.innerHTML = renderSelectOptions([
      { value: '', label: 'Unassigned' },
      ...state.members.map((item) => ({ value: item.uid, label: item.name })),
    ], task.assigneeUid || '');
  }
  if (status) status.value = task.status;
  if (priority) priority.value = task.priority;
  if (due) due.value = task.dueDate || '';
  if (tags) tags.value = task.tags.join(', ');
  if (notes) notes.value = task.notes;
  if (recurrence) recurrence.value = task.recurrence;
  const created = $('drawer-created-at');
  if (created) {
    const date = new Date(task.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    created.textContent = `Created ${date}`;
  }
  const complete = $('drawer-complete-text');
  if (complete) complete.textContent = task.status === 'done' ? 'Completed' : 'Mark Complete';
  updateCalendarActions(task);
  const editable = canEditTasks(role());
  document.querySelectorAll<HTMLElement>('#drawer-body input, #drawer-body select, #drawer-body textarea, #subtask-form button, #drawer-complete-btn').forEach((element) => {
    (element as HTMLInputElement).disabled = !editable && element.id !== 'drawer-title' ? !editable : !editable;
  });
  refreshSubtasks();
}

function refreshSubtasks(): void {
  const task = activeTask();
  const list = $('drawer-subtasks-list');
  const progress = $('drawer-subtask-progress');
  const bar = $('drawer-subtask-bar');
  if (!task || !list || !progress || !bar) return;
  const stats = subtaskProgress(task.subtasks);
  list.innerHTML = renderSubtasks(task);
  progress.textContent = `${stats.done}/${stats.total}`;
  bar.style.width = `${stats.percent}%`;
}

function updateCalendarActions(task: Task): void {
  const exported = calendarExportForTask(task);
  const google = document.getElementById('drawer-google-calendar') as HTMLAnchorElement | null;
  const download = document.getElementById('drawer-ics-download') as HTMLButtonElement | null;
  const status = $('drawer-calendar-status');
  if (google) {
    if (exported.enabled && exported.googleUrl) {
      google.hidden = false;
      google.href = exported.googleUrl;
      google.removeAttribute('aria-disabled');
    } else {
      google.hidden = true;
      google.removeAttribute('href');
    }
  }
  if (download) download.disabled = !exported.enabled;
  if (status) status.textContent = exported.reason;
}

function downloadActiveIcs(): void {
  const task = activeTask();
  if (!task) return;
  const exported = calendarExportForTask(task);
  if (!exported.enabled || !exported.ics || !exported.filename) {
    showToast(exported.reason);
    return;
  }
  const blob = new Blob([exported.ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = exported.filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function saveDrawer(): void {
  const task = activeTask();
  if (!task || !canEditTasks(role())) return;
  const title = (document.getElementById('drawer-title') as HTMLInputElement | null)?.value.trim() || '';
  if (title) task.title = title;
  task.projectId = (document.getElementById('drawer-project') as HTMLSelectElement | null)?.value || '';
  task.assigneeUid = (document.getElementById('drawer-assignee') as HTMLSelectElement | null)?.value || '';
  task.status = ((document.getElementById('drawer-status') as HTMLSelectElement | null)?.value || task.status) as TaskStatus;
  task.priority = ((document.getElementById('drawer-priority') as HTMLSelectElement | null)?.value || task.priority) as Priority;
  task.dueDate = (document.getElementById('drawer-due') as HTMLInputElement | null)?.value || '';
  task.recurrence = ((document.getElementById('drawer-recurrence') as HTMLSelectElement | null)?.value || 'none') as Recurrence;
  task.tags = ((document.getElementById('drawer-tags') as HTMLInputElement | null)?.value || '').split(',').map((tag) => tag.trim()).filter(Boolean);
  task.notes = (document.getElementById('drawer-notes') as HTMLTextAreaElement | null)?.value || '';
  task.updatedBy = state.currentUser?.name || 'Local Staff';
  persist();
  renderWorkspace();
  updateCalendarActions(task);
  void syncTask(task);
}

function openDrawer(taskId: string): void {
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) return;
  state.activeDrawerTaskId = taskId;
  populateDrawer(task);
  $('drawer-backdrop')?.removeAttribute('hidden');
  const drawer = $('task-drawer');
  drawer?.removeAttribute('hidden');
  $('drawer-body') && (($('drawer-body') as HTMLElement).scrollTop = 0);
}

function closeDrawer(): void {
  state.activeDrawerTaskId = null;
  $('drawer-backdrop')?.setAttribute('hidden', '');
  $('task-drawer')?.setAttribute('hidden', '');
}

async function syncTask(task: Task): Promise<void> {
  persist();
  if (!cloud || !state.cloudConnected) return;
  try {
    const sdk = cloud.sdk as unknown as { doc: Function; setDoc: Function };
    await sdk.setDoc(sdk.doc(cloud.db, 'workspaces', state.workspaceId, 'tasks', task.id), task);
  } catch (error) {
    console.warn('Could not save this task to Firestore.', error);
  }
}

async function syncProject(project: Project): Promise<void> {
  if (!cloud || !state.cloudConnected) return;
  try {
    const sdk = cloud.sdk as unknown as { doc: Function; setDoc: Function };
    await sdk.setDoc(sdk.doc(cloud.db, 'workspaces', state.workspaceId, 'projects', project.id), project, { merge: true });
  } catch (error) {
    console.warn('Could not save this department to Firestore.', error);
  }
}

async function deleteCloudTask(taskId: string): Promise<void> {
  if (!cloud || !state.cloudConnected) return;
  try {
    const sdk = cloud.sdk as unknown as { doc: Function; deleteDoc: Function };
    await sdk.deleteDoc(sdk.doc(cloud.db, 'workspaces', state.workspaceId, 'tasks', taskId));
  } catch (error) {
    console.warn('Could not delete this task from Firestore.', error);
  }
}

function stopCloudListeners(): void {
  unsubscribers.forEach((stop) => stop());
  unsubscribers = [];
}

function subscribeWorkspace(): void {
  if (!cloud || !state.cloudConnected) return;
  stopCloudListeners();
  const sdk = cloud.sdk as unknown as {
    collection: Function;
    onSnapshot: Function;
  };
  let seededTasks = false;
  let seededProjects = false;
  const listen = (name: 'tasks' | 'projects' | 'members', apply: (rows: unknown[]) => void) => {
    const stop = sdk.onSnapshot(
      sdk.collection(cloud?.db, 'workspaces', state.workspaceId, name),
      (snapshot: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }) => {
        apply(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })));
        persist();
        renderChrome();
      },
      (error: unknown) => console.warn(`Could not listen for ${name}.`, error),
    ) as () => void;
    unsubscribers.push(stop);
  };
  listen('tasks', (rows) => {
    if (!seededTasks && rows.length === 0 && state.tasks.length > 0) {
      seededTasks = true;
      state.tasks.forEach((task) => {
        void syncTask(task);
      });
      return;
    }
    seededTasks = true;
    state.tasks = rows.flatMap((item) => {
      const task = sanitizeTask(item);
      return task ? [task] : [];
    });
  });
  listen('projects', (rows) => {
    if (!seededProjects && rows.length === 0 && state.projects.length > 0) {
      seededProjects = true;
      state.projects.forEach((project) => {
        void syncProject(project);
      });
      return;
    }
    seededProjects = true;
    state.projects = rows.flatMap((item) => {
      const project = sanitizeProject(item);
      return project ? [project] : [];
    });
  });
  listen('members', (rows) => {
    state.members = rows.flatMap((item) => {
      const member = sanitizeMember(item);
      return member ? [member] : [];
    });
    if (state.currentUser && !state.currentUser.isPreview) {
      const self = state.members.find((member) => member.uid === state.currentUser?.uid);
      if (self) state.currentUser.role = self.role;
    }
  });
}

function setTaskStatus(task: Task, status: TaskStatus): void {
  if (!canEditTasks(role())) return;
  if (task.status !== 'done' && status === 'done' && task.recurrence !== 'none') {
    task.status = 'done';
    const next = spawnNextOccurrence(task, getTodayISO(), generateId('task'), nowMs());
    if (next) {
      next.updatedBy = state.currentUser?.name || 'Local Staff';
      state.tasks.push(next);
      void syncTask(next);
    }
  } else {
    task.status = status;
  }
  task.updatedBy = state.currentUser?.name || 'Local Staff';
  persist();
  void syncTask(task);
  if (state.activeDrawerTaskId === task.id) populateDrawer(task);
  renderChrome();
}

function handleQuickAdd(event: Event): void {
  event.preventDefault();
  if (!canEditTasks(role())) return;
  const titleInput = document.getElementById('quick-add-title') as HTMLInputElement | null;
  const title = titleInput?.value.trim() || '';
  if (!title) return;
  const task: Task = {
    id: generateId('task'),
    title,
    status: 'todo',
    priority: ((document.getElementById('quick-add-priority') as HTMLSelectElement | null)?.value || 'medium') as Priority,
    projectId: (document.getElementById('quick-add-project') as HTMLSelectElement | null)?.value || '',
    assigneeUid: (document.getElementById('quick-add-assignee') as HTMLSelectElement | null)?.value || '',
    dueDate: (document.getElementById('quick-add-due') as HTMLInputElement | null)?.value || '',
    tags: [],
    notes: '',
    subtasks: [],
    createdAt: nowMs(),
    updatedBy: state.currentUser?.name || 'Local Staff',
    recurrence: 'none',
    createdByUid: state.currentUser?.uid || '',
  };
  state.tasks.push(task);
  if (titleInput) titleInput.value = '';
  persist();
  void syncTask(task);
  renderChrome();
}

function createDepartment(event: Event): void {
  event.preventDefault();
  if (!canCreateDepartment(role())) return;
  const input = document.getElementById('project-name-input') as HTMLInputElement | null;
  const name = input?.value.trim() || '';
  if (!name) return;
  const project: Project = { id: generateId('dept'), name, color: state.selectedColor };
  state.projects.push(project);
  persist();
  void syncProject(project);
  closeModal('new-project-modal');
  state.filterType = 'project';
  state.filterValue = project.id;
  renderChrome();
  showToast(name);
}

async function deleteDepartment(projectId: string): Promise<void> {
  if (!canDeleteDepartment(role())) return;
  state.projects = state.projects.filter((project) => project.id !== projectId);
  state.tasks = detachDepartment(state.tasks, projectId);
  if (state.filterType === 'project' && state.filterValue === projectId) {
    state.filterType = 'smart';
    state.filterValue = 'all';
  }
  persist();
  if (cloud && state.cloudConnected) {
    try {
      const sdk = cloud.sdk as unknown as { doc: Function; deleteDoc: Function };
      await sdk.deleteDoc(sdk.doc(cloud.db, 'workspaces', state.workspaceId, 'projects', projectId));
    } catch (error) {
      console.warn('Could not delete the department from Firestore.', error);
    }
  }
  renderChrome();
}

function replaceTask(next: Task): void {
  const index = state.tasks.findIndex((item) => item.id === next.id);
  if (index >= 0) state.tasks[index] = next;
  persist();
  void syncTask(next);
}

function archiveOneTask(taskId: string): void {
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task || !canArchiveTask(role()) || isArchived(task)) return;
  const result = archiveTask({
    task,
    role: role(),
    actorUid: state.currentUser?.uid || 'local-staff',
    nowMs: nowMs(),
  });
  if (!result.ok) {
    showToast(result.message);
    return;
  }
  replaceTask(result.task);
  if (state.activeDrawerTaskId === taskId) closeDrawer();
  renderChrome();
}

function restoreOneTask(taskId: string): void {
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) return;
  const result = restoreTask({ task, role: role() });
  if (!result.ok) {
    showToast(result.message);
    return;
  }
  replaceTask(result.task);
  renderChrome();
}

let pendingDeleteTaskId = '';

function openArchiveConfirm(): void {
  if (!canArchiveTask(role())) return;
  const count = doneTasksForBulkArchive(state.tasks).length;
  if (count === 0) {
    showToast('There are no done tasks to archive.');
    return;
  }
  const copy = $('archive-confirm-copy');
  const button = $('archive-confirm-btn');
  const noun = count === 1 ? 'task' : 'tasks';
  if (copy) copy.textContent = `Archive ${count} done ${noun}? They leave the board and stay in Archived.`;
  if (button) button.textContent = `Archive ${count} done ${noun}`;
  openModal('archive-confirm-modal');
}

function confirmArchiveDone(): void {
  const result = bulkArchiveDoneTasks({
    tasks: state.tasks,
    role: role(),
    actorUid: state.currentUser?.uid || 'local-staff',
    nowMs: nowMs(),
  });
  closeModal('archive-confirm-modal');
  if (!result.ok) {
    showToast(result.message);
    return;
  }
  const archived = result.tasks.filter((task, index) => task !== state.tasks[index]);
  state.tasks = result.tasks;
  persist();
  archived.forEach((task) => {
    void syncTask(task);
  });
  renderChrome();
  showToast(result.count === 1 ? 'Archived 1 done task.' : `Archived ${result.count} done tasks.`);
}

function openDeleteConfirm(taskId: string): void {
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) return;
  const allowed = permanentlyDeleteTask({ task, role: role() });
  if (!allowed.ok) {
    showToast(allowed.message);
    return;
  }
  pendingDeleteTaskId = taskId;
  openModal('delete-confirm-modal');
}

function confirmDeleteTask(): void {
  const task = state.tasks.find((item) => item.id === pendingDeleteTaskId);
  closeModal('delete-confirm-modal');
  if (!task) return;
  const allowed = permanentlyDeleteTask({ task, role: role() });
  if (!allowed.ok) {
    showToast(allowed.message);
    return;
  }
  state.tasks = state.tasks.filter((item) => item.id !== task.id);
  persist();
  void deleteCloudTask(task.id);
  pendingDeleteTaskId = '';
  closeDrawer();
  renderChrome();
}

function addSubtask(event: Event): void {
  event.preventDefault();
  const task = activeTask();
  if (!task || !canEditTasks(role())) return;
  const input = document.getElementById('new-subtask-input') as HTMLInputElement | null;
  const title = input?.value.trim() || '';
  if (!title) return;
  task.subtasks.push({ id: generateId('st'), title, done: false });
  if (input) input.value = '';
  persist();
  refreshSubtasks();
  renderWorkspace();
}

function toggleSubtask(subtaskId: string): void {
  const task = activeTask();
  if (!task || !canEditTasks(role())) return;
  const subtask = task.subtasks.find((item) => item.id === subtaskId);
  if (!subtask) return;
  subtask.done = !subtask.done;
  persist();
  refreshSubtasks();
  renderWorkspace();
}

function deleteSubtask(subtaskId: string): void {
  const task = activeTask();
  if (!task || !canEditTasks(role())) return;
  task.subtasks = task.subtasks.filter((item) => item.id !== subtaskId);
  persist();
  refreshSubtasks();
  renderWorkspace();
}

function exportJson(): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    workspaceId: state.workspaceId,
    projects: state.projects,
    members: state.members,
    tasks: state.tasks,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `taskflow-school-backup-${getTodayISO()}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function importJson(event: Event): void {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = sanitizeWorkspaceImport(JSON.parse(String(reader.result)));
      if (data.projects.length === 0 && data.tasks.length === 0) throw new Error('empty backup');
      state.projects = data.projects;
      state.members = data.members;
      state.tasks = data.tasks;
      persist();
      closeDrawer();
      renderChrome();
      showToast('Backup imported.');
    } catch {
      showToast('That backup file could not be read.');
    }
  };
  reader.readAsText(file);
  (event.target as HTMLInputElement).value = '';
}

function readFirebaseForm(): { domain: string; workspaceId: string; config: FirebaseConfig | null } | null {
  const domain = normalizeDomain((document.getElementById('allowed-domain-input') as HTMLInputElement | null)?.value || '');
  const workspaceId = resolveWorkspaceId((document.getElementById('workspace-id-input') as HTMLInputElement | null)?.value);
  const raw = (document.getElementById('firebase-config-input') as HTMLTextAreaElement | null)?.value.trim() || '';
  if (!raw) return { domain, workspaceId, config: null };
  const parsed = parseFirebaseConfig(raw);
  if (!parsed) {
    showToast('Config JSON must include apiKey and projectId.');
    return null;
  }
  return { domain, workspaceId, config: parsed };
}

async function saveFirebase(signIn: boolean): Promise<void> {
  const form = readFirebaseForm();
  if (!form) return;
  state.allowedDomain = form.domain;
  state.workspaceId = form.workspaceId;
  storage.set(STORAGE_KEYS.ALLOWED_DOMAIN, form.domain);
  storage.set(STORAGE_KEYS.WORKSPACE_ID, form.workspaceId);
  if (form.config) storage.set(STORAGE_KEYS.CUSTOM_FB_CONFIG, JSON.stringify(form.config));
  else storage.remove(STORAGE_KEYS.CUSTOM_FB_CONFIG);
  await initFirebase(signIn);
  if (!signIn) showToast('Workspace settings saved.');
}

async function initFirebase(promptSignIn: boolean): Promise<void> {
  const resolved = await resolveFirebaseConfig({
    localRaw: storage.get(STORAGE_KEYS.CUSTOM_FB_CONFIG, null),
    bakedRaw: import.meta.env.VITE_FIREBASE_CONFIG,
    pageUrl: window.location.href,
    fetchInit: async (url) => {
      try {
        return await fetch(url);
      } catch {
        return null;
      }
    },
  });
  state.configSource = resolved.source;
  const config = resolved.config;
  if (!config) {
    state.firebaseReady = false;
    state.cloudConnected = false;
    updateSyncIndicators();
    return;
  }
  cloud = await connectFirebase(config);
  if (!cloud) {
    showToast('Offline mode: Firebase could not be reached. Changes stay on this computer.');
    return;
  }
  state.firebaseReady = true;
  renderChrome();
  const sdk = cloud.sdk as unknown as {
    onAuthStateChanged: Function;
    signInWithPopup: Function;
    GoogleAuthProvider: new () => { setCustomParameters: (params: Record<string, string>) => void };
    signOut: Function;
  };
  sdk.onAuthStateChanged(cloud.auth, async (user: { uid: string; email?: string; displayName?: string; photoURL?: string } | null) => {
    if (!user) {
      if (!state.currentUser?.isPreview) state.currentUser = null;
      state.cloudConnected = false;
      renderChrome();
      return;
    }
    const email = (user.email || '').toLowerCase();
    state.currentUser = {
      uid: user.uid,
      name: user.displayName || email.split('@')[0] || 'Staff',
      email,
      photoURL: user.photoURL || '',
      role: 'faculty',
      isPreview: false,
    };
    state.cloudConnected = true;
    await ensureCloudMember();
    if (state.membership === 'approved') subscribeWorkspace();
    else listenForOwnMembership();
    renderChrome();
  });
  if (configUsesEmulator(config)) {
    (window as unknown as { taskflowEmulatorSignIn?: (email: string, password: string) => Promise<void> }).taskflowEmulatorSignIn = emulatorSignIn;
  }
  updateSyncIndicators();
  if (promptSignIn) await signInWithGoogle();
}

async function emulatorSignIn(email: string, password: string): Promise<void> {
  if (!cloud) throw new Error('Firebase is not connected.');
  const sdk = cloud.sdk as unknown as {
    signInWithEmailAndPassword: (auth: unknown, email: string, password: string) => Promise<unknown>;
  };
  await sdk.signInWithEmailAndPassword(cloud.auth, email, password);
  closeModal('sync-modal');
}

function applyOwnMembership(member: Member): void {
  state.membership = membershipStatus(member);
  if (state.currentUser) state.currentUser.role = member.role;
  const idx = state.members.findIndex((item) => item.uid === member.uid);
  if (idx >= 0) state.members[idx] = member;
  else state.members.push(member);
}

async function ensureCloudMember(): Promise<void> {
  if (!cloud || !state.currentUser || state.currentUser.isPreview) return;
  const sdk = cloud.sdk as unknown as { doc: Function; getDoc: Function; setDoc: Function };
  const settingsRef = sdk.doc(cloud.db, 'workspaces', state.workspaceId, 'settings', 'config');
  let settingsSnap = await sdk.getDoc(settingsRef);
  const firstUser = !settingsSnap.exists();
  if (firstUser) {
    await sdk.setDoc(settingsRef, {
      adminUids: [state.currentUser.uid],
      autoApproveDomain: false,
      trustedDomain: '',
    });
    settingsSnap = await sdk.getDoc(settingsRef);
  }
  const settings = settingsSnap.data() || {};
  state.autoApproveDomain = settings.autoApproveDomain === true;
  state.trustedDomain = typeof settings.trustedDomain === 'string' ? settings.trustedDomain : '';
  const memberRef = sdk.doc(cloud.db, 'workspaces', state.workspaceId, 'members', state.currentUser.uid);
  const memberSnap = await sdk.getDoc(memberRef);
  if (memberSnap.exists()) {
    const storedRole = memberSnap.data().role;
    const role = normalizeRole(storedRole);
    const status = membershipStatus(memberSnap.data());
    const member: Member = {
      uid: state.currentUser.uid,
      name: state.currentUser.name,
      email: state.currentUser.email,
      photoURL: state.currentUser.photoURL,
      role,
      status,
    };
    if (storedRole === 'teacher' || !memberSnap.data().status) {
      await sdk.setDoc(memberRef, member, { merge: true });
    }
    applyOwnMembership(member);
  } else {
    const created = nextMembershipOnSignIn({
      isFirstUser: firstUser || (Array.isArray(settings.adminUids) && settings.adminUids.includes(state.currentUser.uid)),
      autoApproveDomain: state.autoApproveDomain,
      trustedDomain: state.trustedDomain,
      verifiedEmail: state.currentUser.email,
    });
    const member: Member = {
      uid: state.currentUser.uid,
      name: state.currentUser.name,
      email: state.currentUser.email,
      photoURL: state.currentUser.photoURL,
      role: created.role,
      status: created.status,
    };
    await sdk.setDoc(memberRef, member);
    applyOwnMembership(member);
  }
  persist();
}

function listenForOwnMembership(): void {
  if (!cloud || !state.currentUser) return;
  stopCloudListeners();
  const sdk = cloud.sdk as unknown as { doc: Function; onSnapshot: Function };
  const stop = sdk.onSnapshot(
    sdk.doc(cloud.db, 'workspaces', state.workspaceId, 'members', state.currentUser.uid),
    (snapshot: { exists: () => boolean; data: () => Record<string, unknown> }) => {
      if (!snapshot.exists() || !state.currentUser) return;
      const member = sanitizeMember({ uid: state.currentUser.uid, ...snapshot.data() });
      if (!member) return;
      applyOwnMembership(member);
      if (state.membership === 'approved') subscribeWorkspace();
      renderChrome();
    },
  ) as () => void;
  unsubscribers.push(stop);
}

async function signInWithGoogle(): Promise<void> {
  if (!cloud || !state.firebaseReady) {
    openSync();
    showToast('Google sign-in is not connected on this host yet.');
    return;
  }
  if (window.location.protocol === 'file:' || !window.location.hostname) {
    state.unauthorizedDomain = true;
    openSync();
    showToast('Open the site from Firebase Hosting or from npm run dev. A file on the desktop cannot use Google sign-in.');
    return;
  }
  const sdk = cloud.sdk as unknown as {
    GoogleAuthProvider: new () => { setCustomParameters: (params: Record<string, string>) => void };
    signInWithPopup: Function;
    signOut: Function;
  };
  const provider = new sdk.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account', ...(state.allowedDomain ? { hd: state.allowedDomain } : {}) });
  try {
    const result = await sdk.signInWithPopup(cloud.auth, provider);
    state.unauthorizedDomain = false;
    closeModal('sync-modal');
  } catch (error) {
    const code = (error as { code?: string }).code || '';
    if (code === 'auth/unauthorized-domain') {
      state.unauthorizedDomain = true;
      openSync();
      showToast('Add this website address to Firebase Authorized domains.');
      return;
    }
    if (code !== 'auth/popup-closed-by-user') console.warn('Google sign-in did not finish.', error);
  }
}

function openSync(): void {
  const domain = document.getElementById('allowed-domain-input') as HTMLInputElement | null;
  const workspace = document.getElementById('workspace-id-input') as HTMLInputElement | null;
  const config = document.getElementById('firebase-config-input') as HTMLTextAreaElement | null;
  if (domain) domain.value = state.allowedDomain;
  if (workspace) workspace.value = state.workspaceId;
  const saved = storage.get(STORAGE_KEYS.CUSTOM_FB_CONFIG, null);
  if (config) config.value = saved || '';
  updateSyncIndicators();
  openModal('sync-modal');
}

function previewSignIn(): void {
  const select = document.getElementById('preview-staff-select') as HTMLSelectElement | null;
  const member = state.members.find((item) => item.uid === select?.value) || state.members[0];
  if (!member) return;
  state.currentUser = { ...member, role: normalizeRole(member.role), isPreview: true };
  closeModal('sync-modal');
  renderChrome();
}

function signOut(): void {
  state.currentUser = null;
  state.cloudConnected = false;
  state.membership = 'approved';
  stopCloudListeners();
  if (cloud) {
    const signOutFn = cloud.sdk.signOut as ((auth: unknown) => Promise<void>) | undefined;
    void signOutFn?.(cloud.auth);
  }
  renderChrome();
}

async function reviewAccess(uid: string, status: 'approved' | 'denied', nextRole: Role): Promise<void> {
  if (!canManageRoles(role()) || !cloud || !state.cloudConnected) return;
  const member = state.members.find((item) => item.uid === uid);
  if (!member) return;
  try {
    const sdk = cloud.sdk as unknown as { doc: Function; writeBatch: Function; updateDoc: Function };
    if (status === 'approved' && nextRole === 'admin') {
      const batch = sdk.writeBatch(cloud.db);
      batch.update(sdk.doc(cloud.db, 'workspaces', state.workspaceId, 'members', uid), { status, role: nextRole });
      const adminUids = [...new Set([...state.members.filter((item) => item.role === 'admin').map((item) => item.uid), uid])];
      batch.update(sdk.doc(cloud.db, 'workspaces', state.workspaceId, 'settings', 'config'), { adminUids });
      await batch.commit();
    } else {
      await sdk.updateDoc(sdk.doc(cloud.db, 'workspaces', state.workspaceId, 'members', uid), { status, role: status === 'denied' ? member.role : nextRole });
    }
  } catch (error) {
    console.warn('Could not review that access request.', error);
    showToast('That access request could not be updated.');
  }
}

async function rerequestAccess(): Promise<void> {
  if (!cloud || !state.currentUser) return;
  const next = reRequestAccess(state.membership);
  if (!next.ok) return;
  try {
    const sdk = cloud.sdk as unknown as { doc: Function; updateDoc: Function };
    await sdk.updateDoc(sdk.doc(cloud.db, 'workspaces', state.workspaceId, 'members', state.currentUser.uid), { status: 'pending' });
    state.membership = 'pending';
    renderChrome();
  } catch (error) {
    console.warn('Could not send the access request again.', error);
  }
}

async function saveAutoApprove(): Promise<void> {
  if (!canManageRoles(role()) || !cloud || !state.cloudConnected) return;
  const toggle = document.getElementById('auto-approve-toggle') as HTMLInputElement | null;
  const domainInput = document.getElementById('trusted-domain-input') as HTMLInputElement | null;
  const autoApproveDomain = Boolean(toggle?.checked);
  const trustedDomain = (domainInput?.value || '').trim().toLowerCase();
  try {
    const sdk = cloud.sdk as unknown as { doc: Function; updateDoc: Function };
    await sdk.updateDoc(sdk.doc(cloud.db, 'workspaces', state.workspaceId, 'settings', 'config'), {
      autoApproveDomain,
      trustedDomain,
    });
    state.autoApproveDomain = autoApproveDomain;
    state.trustedDomain = trustedDomain;
    const status = $('auto-approve-status');
    if (status) status.textContent = autoApproveDomain ? `Auto-approve is on for @${trustedDomain}.` : 'Auto-approve is off. New sign-ins wait for an admin.';
  } catch (error) {
    console.warn('Could not save the approval setting.', error);
    showToast('Only an admin can change auto-approve.');
  }
}

async function changeMemberRole(uid: string, nextRole: Role): Promise<void> {
  const result = applyRoleChange({
    actorRole: role(),
    members: state.members,
    targetUid: uid,
    nextRole,
  });
  if (!result.ok) {
    showToast(result.message);
    const status = $('staff-roles-status');
    if (status) status.textContent = result.message;
    renderChrome();
    return;
  }
  state.members = result.members;
  if (state.currentUser) {
    const self = result.members.find((member) => member.uid === state.currentUser?.uid);
    if (self) state.currentUser.role = self.role;
  }
  persist();
  if (cloud && state.cloudConnected) {
    try {
      const sdk = cloud.sdk as unknown as {
        doc: Function;
        writeBatch: Function;
      };
      const batch = sdk.writeBatch(cloud.db);
      const member = result.members.find((item) => item.uid === uid);
      if (member) {
        batch.update(sdk.doc(cloud.db, 'workspaces', state.workspaceId, 'members', uid), { role: member.role });
      }
      batch.update(sdk.doc(cloud.db, 'workspaces', state.workspaceId, 'settings', 'config'), { adminUids: result.adminUids });
      await batch.commit();
    } catch (error) {
      console.warn('Could not save the role change to Firestore.', error);
      showToast('The role change could not be saved to the shared board.');
    }
  }
  renderChrome();
}

function resetDemo(): void {
  if (!canResetWorkspace(role())) return;
  storage.remove(STORAGE_KEYS.CUSTOM_FB_CONFIG);
  storage.remove(STORAGE_KEYS.ALLOWED_DOMAIN);
  storage.remove(STORAGE_KEYS.WORKSPACE_ID);
  state.allowedDomain = '';
  state.workspaceId = DEFAULT_WORKSPACE_ID;
  state.firebaseReady = false;
  state.cloudConnected = false;
  state.currentUser = null;
  state.configSource = 'none';
  stopCloudListeners();
  cloud = null;
  const config = document.getElementById('firebase-config-input') as HTMLTextAreaElement | null;
  if (config) config.value = '';
  renderChrome();
  void initFirebase(false);
}

function openProjectModal(): void {
  if (!canCreateDepartment(role())) return;
  state.selectedColor = PROJECT_COLORS[0];
  const picker = $('project-color-picker');
  if (picker) {
    picker.innerHTML = PROJECT_COLORS.map((color) => `<button type="button" data-action="select-color" data-color="${color}" class="min-h-11 min-w-11 rounded-full border border-slate-400" style="background-color: ${color}" aria-label="${escapeHTML(color)}"></button>`).join('');
  }
  const input = document.getElementById('project-name-input') as HTMLInputElement | null;
  if (input) input.value = '';
  openModal('new-project-modal');
}

function onClick(event: MouseEvent): void {
  const target = event.target as HTMLElement | null;
  const control = target?.closest<HTMLElement>('[data-action]');
  if (!control) return;
  const action = control.dataset.action;
  const taskId = control.dataset.taskId || control.closest<HTMLElement>('[data-task-id]')?.dataset.taskId || '';
  if (action === 'toggle-theme') {
    const dark = document.documentElement.classList.toggle('dark');
    storage.set(STORAGE_KEYS.THEME, dark ? 'dark' : 'light');
  } else if (action === 'open-sidebar') setSidebar(true);
  else if (action === 'close-sidebar') setSidebar(false);
  else if (action === 'select-filter') {
    state.filterType = (control.dataset.filterType as 'smart' | 'project' | 'assignee') || 'smart';
    state.filterValue = control.dataset.filterValue || 'all';
    if (window.innerWidth < 1024) setSidebar(false);
    renderChrome();
  } else if (action === 'open-project-modal') openProjectModal();
  else if (action === 'close-project-modal') closeModal('new-project-modal');
  else if (action === 'delete-project' && control.dataset.projectId) {
    event.stopPropagation();
    void deleteDepartment(control.dataset.projectId);
  } else if (action === 'select-color' && control.dataset.color) state.selectedColor = control.dataset.color;
  else if (action === 'open-sync') openSync();
  else if (action === 'google-sign-in') void signInWithGoogle();
  else if (action === 'close-sync') closeModal('sync-modal');
  else if (action === 'preview-sign-in') previewSignIn();
  else if (action === 'sign-out') signOut();
  else if (action === 'save-auto-approve') void saveAutoApprove();
  else if (action === 'approve-faculty' && control.dataset.memberUid) void reviewAccess(control.dataset.memberUid, 'approved', 'faculty');
  else if (action === 'approve-admin' && control.dataset.memberUid) void reviewAccess(control.dataset.memberUid, 'approved', 'admin');
  else if (action === 'deny-access' && control.dataset.memberUid) void reviewAccess(control.dataset.memberUid, 'denied', 'faculty');
  else if (action === 'rerequest-access') void rerequestAccess();
  else if (action === 'export-json') exportJson();
  else if (action === 'dismiss-onboarding') {
    state.onboardingDismissed = true;
    storage.set(STORAGE_KEYS.ONBOARDING, '1');
    $('onboarding-banner')?.setAttribute('hidden', '');
  } else if (action === 'set-view') {
    state.viewMode = control.dataset.view === 'list' ? 'list' : 'board';
    storage.set(STORAGE_KEYS.VIEW_MODE, state.viewMode);
    renderChrome();
  } else if (action === 'set-group') {
    state.listGroupBy = (control.dataset.group as ListGroupBy) || 'status';
    renderWorkspace();
  } else if (action === 'open-task' && taskId) openDrawer(taskId);
  else if (action === 'toggle-task' && taskId) {
    const task = state.tasks.find((item) => item.id === taskId);
    if (task) setTaskStatus(task, task.status === 'done' ? 'todo' : 'done');
  } else if (action === 'close-drawer') closeDrawer();
  else if (action === 'download-ics') downloadActiveIcs();
  else if (action === 'archive-task') {
    if (state.activeDrawerTaskId) archiveOneTask(state.activeDrawerTaskId);
  } else if (action === 'archive-done') openArchiveConfirm();
  else if (action === 'close-archive-confirm') closeModal('archive-confirm-modal');
  else if (action === 'confirm-archive-done') confirmArchiveDone();
  else if (action === 'restore-task' && control.dataset.taskId) restoreOneTask(control.dataset.taskId);
  else if (action === 'delete-archived-task' && control.dataset.taskId) openDeleteConfirm(control.dataset.taskId);
  else if (action === 'close-delete-confirm') closeModal('delete-confirm-modal');
  else if (action === 'confirm-delete-task') confirmDeleteTask();
  else if (action === 'toggle-complete-drawer') {
    const task = activeTask();
    if (task) setTaskStatus(task, task.status === 'done' ? 'todo' : 'done');
  } else if (action === 'toggle-subtask' && control.dataset.subtaskId) toggleSubtask(control.dataset.subtaskId);
  else if (action === 'delete-subtask' && control.dataset.subtaskId) deleteSubtask(control.dataset.subtaskId);
  else if (action === 'insert-sample') {
    const config = document.getElementById('firebase-config-input') as HTMLTextAreaElement | null;
    if (config) config.value = JSON.stringify(sampleFirebaseConfig(), null, 2);
  } else if (action === 'save-firebase') void saveFirebase(control.dataset.signin === 'true');
  else if (action === 'reset-firebase') resetDemo();
  else if (action === 'copy-domain') void navigator.clipboard?.writeText(window.location.hostname || '').catch(() => undefined);
  else if (action === 'copy-rules') {
    const text = $('firestore-rules-code')?.textContent || '';
    void navigator.clipboard?.writeText(text).catch(() => undefined);
  } else if (action === 'push-cloud') showToast('Sync Local Data to Cloud');
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    closeDrawer();
    closeModal('new-project-modal');
    closeModal('sync-modal');
    closeModal('archive-confirm-modal');
    closeModal('delete-confirm-modal');
    return;
  }
  const tag = (event.target as HTMLElement | null)?.tagName.toLowerCase() || '';
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  if (event.key.toLowerCase() === 'n') {
    event.preventDefault();
    document.getElementById('quick-add-title')?.focus();
  } else if (event.key === '/') {
    event.preventDefault();
    (document.getElementById('search-input') || document.getElementById('mobile-search-input'))?.focus();
  }
}

function bind(): void {
  document.body.addEventListener('click', onClick);
  document.addEventListener('keydown', onKeydown);
  document.getElementById('quick-add-form')?.addEventListener('submit', handleQuickAdd);
  document.getElementById('new-project-form')?.addEventListener('submit', createDepartment);
  document.getElementById('subtask-form')?.addEventListener('submit', addSubtask);
  document.getElementById('search-input')?.addEventListener('input', (event) => {
    state.searchQuery = (event.target as HTMLInputElement).value.trim().toLowerCase();
    const mobile = document.getElementById('mobile-search-input') as HTMLInputElement | null;
    if (mobile && mobile.value !== (event.target as HTMLInputElement).value) mobile.value = (event.target as HTMLInputElement).value;
    renderWorkspace();
  });
  document.getElementById('mobile-search-input')?.addEventListener('input', (event) => {
    state.searchQuery = (event.target as HTMLInputElement).value.trim().toLowerCase();
    renderWorkspace();
  });
  document.getElementById('list-sort-select')?.addEventListener('change', (event) => {
    state.listSortBy = (event.target as HTMLSelectElement).value as ListSortBy;
    renderWorkspace();
  });
  document.querySelectorAll<HTMLElement>('[data-drawer-field]').forEach((field) => {
    field.addEventListener('input', () => saveDrawer());
    field.addEventListener('change', () => saveDrawer());
  });
  document.getElementById('import-json-input')?.addEventListener('change', importJson);
  document.getElementById('staff-roles-list')?.addEventListener('change', (event) => {
    const select = (event.target as HTMLElement | null)?.closest<HTMLSelectElement>('select[data-role-member]');
    if (!select?.dataset.roleMember) return;
    const nextRole = select.value === 'admin' ? 'admin' : 'faculty';
    void changeMemberRole(select.dataset.roleMember, nextRole);
  });
  document.addEventListener('dragstart', (event) => {
    const card = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-task-id]');
    if (!card) return;
    draggedTaskId = card.dataset.taskId || '';
    event.dataTransfer?.setData('text/plain', draggedTaskId);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  });
  document.addEventListener('dragover', (event) => {
    if ((event.target as HTMLElement | null)?.closest('[data-column]')) event.preventDefault();
  });
  document.addEventListener('drop', (event) => {
    const column = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-column]');
    if (!column) return;
    event.preventDefault();
    const id = event.dataTransfer?.getData('text/plain') || draggedTaskId;
    const task = state.tasks.find((item) => item.id === id);
    const status = column.dataset.column as TaskStatus | undefined;
    if (!task || !status || task.status === status) return;
    setTaskStatus(task, status);
  });
}

function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(serviceWorkerHref(window.location.href)).catch((error) => {
      console.warn('The offline copy could not be registered.', error);
    });
  });
}

bind();
initTheme();
loadLocal();
renderChrome();
window.matchMedia('print').addEventListener('change', () => renderPrintBriefingIfNeeded());
window.addEventListener('beforeprint', () => renderPrintBriefingIfNeeded());
registerServiceWorker();
void initFirebase(false);
