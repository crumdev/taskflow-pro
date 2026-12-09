export type Role = 'admin' | 'teacher' | 'parent';
export type TaskStatus = 'todo' | 'inprogress' | 'done';
export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type Recurrence = 'none' | 'weekly' | 'monthly' | 'quarterly';
export type Audience = 'staff' | 'families';
export type FilterType = 'smart' | 'project' | 'assignee';
export type ListGroupBy = 'status' | 'project' | 'assignee';
export type ListSortBy = 'created' | 'due' | 'priority';
export type Locale = 'en' | 'es';

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

/** Staff work item. There is no field for a student's name or identifier. */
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
  audience: Audience;
  createdByUid: string;
}

export interface Project {
  id: string;
  name: string;
  color: string;
}

export interface Member {
  uid: string;
  name: string;
  email: string;
  photoURL: string;
  role: Role;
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
  role: Role;
}

export interface TaskGroup {
  key: string;
  label: string;
  items: Task[];
}
