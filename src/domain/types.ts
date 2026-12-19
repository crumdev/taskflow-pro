export type Role = 'admin' | 'faculty';
export type TaskStatus = 'todo' | 'inprogress' | 'done';
export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type Recurrence = 'none' | 'weekly' | 'monthly' | 'quarterly';
export type FilterType = 'smart' | 'project' | 'assignee';
export type ListGroupBy = 'status' | 'project' | 'assignee';
export type ListSortBy = 'created' | 'due' | 'priority';

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  priority: Priority;
  projectId: string;
  assigneeUid: string;
  dueDate: string;
  tags: string[];
  notes: string;
  subtasks: Subtask[];
  createdAt: number;
  updatedBy: string;
  recurrence: Recurrence;
  createdByUid: string;
  archived?: boolean;
  archivedAt?: number;
  archivedBy?: string;
}

export interface Project {
  id: string;
  name: string;
  color: string;
}

export type MembershipStatus = 'pending' | 'approved' | 'denied';

export interface Member {
  uid: string;
  name: string;
  email: string;
  photoURL: string;
  role: Role;
  status?: MembershipStatus;
}

export interface FilterInput {
  tasks: Task[];
  projects: Project[];
  members: Member[];
  filterType: FilterType;
  filterValue: string;
  searchQuery: string;
  currentUserUid: string | null;
  todayISO: string;
}

export interface TaskGroup {
  key: string;
  label: string;
  items: Task[];
}
