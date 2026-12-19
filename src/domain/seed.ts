import { addDaysISO } from './dates';
import type { Member, Project, Task } from './types';

export function createSeed(todayISO: string): { projects: Project[]; members: Member[]; tasks: Task[] } {
  const upcoming = addDaysISO(todayISO, 2);
  const projects: Project[] = [
    { id: 'dept-admin', name: 'Administration', color: '#6366f1' },
    { id: 'dept-curriculum', name: 'Curriculum & Instruction', color: '#10b981' },
    { id: 'dept-sped', name: 'Special Education (IEP)', color: '#f59e0b' },
    { id: 'dept-facilities', name: 'Facilities & Safety', color: '#0ea5e9' },
  ];
  const members: Member[] = [
    { uid: 'staff-sarah', name: 'Sarah Jenkins (Principal)', email: 's.jenkins@oakridge.edu', photoURL: '', role: 'admin', status: 'approved' },
    { uid: 'staff-marcus', name: 'Marcus Rivera (Dept Chair)', email: 'm.rivera@oakridge.edu', photoURL: '', role: 'faculty', status: 'approved' },
    { uid: 'staff-elena', name: 'Elena Rostova (IEP Coord)', email: 'e.rostova@oakridge.edu', photoURL: '', role: 'faculty', status: 'approved' },
    { uid: 'staff-david', name: 'David Kim (Facilities)', email: 'd.kim@oakridge.edu', photoURL: '', role: 'faculty', status: 'approved' },
  ];
  const tasks: Task[] = [
    {
      id: 'task-1',
      title: 'Finalize Fall Semester Bell Schedule & Duty Roster',
      status: 'inprogress',
      priority: 'high',
      projectId: 'dept-admin',
      assigneeUid: 'staff-sarah',
      dueDate: todayISO,
      tags: ['schedule', 'staffing'],
      notes: 'Coordinate lunch supervision blocks with grade-level leads before Friday staff briefing.',
      subtasks: [
        { id: 'st-1', title: 'Confirm morning bus drop-off coverage', done: true },
        { id: 'st-2', title: 'Publish shared Google Sheet to all faculty', done: false },
      ],
      createdAt: 500,
      updatedBy: 'Sarah Jenkins',
      recurrence: 'none',
      createdByUid: 'staff-sarah',
    },
    {
      id: 'task-2',
      title: 'Q3 Annual IEP Review Calendar Audit',
      status: 'todo',
      priority: 'urgent',
      projectId: 'dept-sped',
      assigneeUid: 'staff-elena',
      dueDate: todayISO,
      tags: ['compliance', 'iep'],
      notes: 'Send meeting notices at least 10 school days ahead.',
      subtasks: [
        { id: 'st-3', title: 'Verify specialist availability', done: true },
        { id: 'st-4', title: 'Send calendar invites', done: false },
      ],
      createdAt: 400,
      updatedBy: 'Elena Rostova',
      recurrence: 'none',
      createdByUid: 'staff-elena',
    },
    {
      id: 'task-3',
      title: 'Order STEM Lab Chromebook Charging Carts',
      status: 'todo',
      priority: 'medium',
      projectId: 'dept-curriculum',
      assigneeUid: 'staff-marcus',
      dueDate: upcoming,
      tags: ['edtech', 'budget'],
      notes: 'Purchase order approved by district IT. Need 2 carts for Room 204.',
      subtasks: [],
      createdAt: 300,
      updatedBy: 'Marcus Rivera',
      recurrence: 'none',
      createdByUid: 'staff-marcus',
    },
    {
      id: 'task-4',
      title: 'Complete Monthly Fire Drill & AED Inspection Log',
      status: 'done',
      priority: 'high',
      projectId: 'dept-facilities',
      assigneeUid: 'staff-david',
      dueDate: todayISO,
      tags: ['safety', 'monthly'],
      notes: 'Gymnasium and main hallway AED pads were checked.',
      subtasks: [{ id: 'st-5', title: 'Check North Wing exit signage', done: true }],
      createdAt: 200,
      updatedBy: 'David Kim',
      recurrence: 'none',
      createdByUid: 'staff-david',
    },
  ];
  return { projects, members, tasks };
}
