import { groupTasks } from './filter';
import type { Member, Project, Task, TaskStatus } from './types';

const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'To Do',
  inprogress: 'In Progress',
  done: 'Done',
};

export interface BriefingRow {
  title: string;
  assignee: string;
  dueDate: string;
  status: string;
}

export interface BriefingGroup {
  key: string;
  label: string;
  rows: BriefingRow[];
}

export function formatPrintDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export function briefingRows(input: {
  tasks: Task[];
  projects: Pick<Project, 'id' | 'name'>[];
  members: Pick<Member, 'uid' | 'name'>[];
}): BriefingGroup[] {
  const active = input.tasks.filter((task) => task.archived !== true);
  return groupTasks(active, 'project', input.projects, input.members).map((group) => ({
    key: group.key,
    label: group.key === '__none__' ? 'No Department' : group.label,
    rows: group.items.map((task) => ({
      title: task.title,
      assignee: input.members.find((member) => member.uid === task.assigneeUid)?.name || 'Unassigned',
      dueDate: task.dueDate || 'No due date',
      status: STATUS_LABEL[task.status] || STATUS_LABEL.todo,
    })),
  }));
}
