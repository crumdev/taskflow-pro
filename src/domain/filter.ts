import type { FilterInput, ListGroupBy, ListSortBy, Member, Priority, Project, Task, TaskGroup } from './types';

const PRIORITY_WEIGHT: Record<Priority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const STATUS_GROUPS: { key: Task['status']; label: string }[] = [
  { key: 'todo', label: 'To Do' },
  { key: 'inprogress', label: 'In Progress' },
  { key: 'done', label: 'Done' },
];

function matchesView(task: Task, input: FilterInput): boolean {
  const archived = task.archived === true;
  if (input.filterType === 'smart' && input.filterValue === 'archived') return archived;
  if (archived) return false;
  if (input.filterType === 'project') return task.projectId === input.filterValue;
  if (input.filterType === 'assignee') return task.assigneeUid === input.filterValue;

  const open = task.status !== 'done';
  switch (input.filterValue) {
    case 'my':
      return Boolean(input.currentUserUid) && task.assigneeUid === input.currentUserUid && open;
    case 'today':
      return task.dueDate === input.todayISO && open;
    case 'upcoming':
      return Boolean(task.dueDate) && task.dueDate > input.todayISO && open;
    case 'high':
      return (task.priority === 'high' || task.priority === 'urgent') && open;
    default:
      return true;
  }
}

export function getFilteredTasks(input: FilterInput): Task[] {
  const query = input.searchQuery.trim().toLowerCase();
  return input.tasks.filter((task) => {
    if (!matchesView(task, input)) return false;
    if (!query) return true;
    const project = input.projects.find((item) => item.id === task.projectId);
    const member = input.members.find((item) => item.uid === task.assigneeUid);
    const haystack = [task.title, task.notes, task.tags.join(' '), project?.name ?? '', member?.name ?? '']
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });
}

export function sortTasks(tasks: Task[], sortBy: ListSortBy): Task[] {
  return [...tasks].sort((a, b) => {
    if (sortBy === 'due') {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (sortBy === 'priority') {
      return (PRIORITY_WEIGHT[b.priority] ?? 0) - (PRIORITY_WEIGHT[a.priority] ?? 0);
    }
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

export function groupTasks(
  tasks: Task[],
  groupBy: ListGroupBy,
  projects: Pick<Project, 'id' | 'name'>[],
  members: Pick<Member, 'uid' | 'name'>[],
): TaskGroup[] {
  if (groupBy === 'status') {
    return STATUS_GROUPS.map((status) => ({
      key: status.key,
      label: status.label,
      items: tasks.filter((task) => (task.status || 'todo') === status.key),
    })).filter((group) => group.items.length > 0);
  }

  if (groupBy === 'project') {
    const groups = projects
      .map((project) => ({
        key: project.id,
        label: project.name,
        items: tasks.filter((task) => task.projectId === project.id),
      }))
      .filter((group) => group.items.length > 0);
    const unaffiliated = tasks.filter((task) => !task.projectId);
    if (unaffiliated.length > 0) {
      groups.push({ key: '__none__', label: 'No Department', items: unaffiliated });
    }
    return groups;
  }

  const groups = members
    .map((member) => ({
      key: member.uid,
      label: member.name,
      items: tasks.filter((task) => task.assigneeUid === member.uid),
    }))
    .filter((group) => group.items.length > 0);
  const unaffiliated = tasks.filter((task) => !task.assigneeUid);
  if (unaffiliated.length > 0) {
    groups.push({ key: '__unassigned__', label: 'Unassigned', items: unaffiliated });
  }
  return groups;
}
