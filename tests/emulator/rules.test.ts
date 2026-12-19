import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, deleteDoc, getDoc } from 'firebase/firestore';

const PROJECT_ID = 'demo-taskflow';
const WS = 'oakridge-main';

let env: RulesTestEnvironment;

function staff(uid: string, email: string) {
  return env.authenticatedContext(uid, {
    email,
    email_verified: true,
  });
}

async function seedWorkspace() {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'workspaces', WS, 'settings', 'config'), { adminUids: ['admin-1'] });
    await setDoc(doc(db, 'workspaces', WS, 'members', 'admin-1'), {
      uid: 'admin-1',
      name: 'Ada Admin',
      email: 'ada@yourschool.org',
      photoURL: '',
      role: 'admin',
    });
    await setDoc(doc(db, 'workspaces', WS, 'members', 'teacher-1'), {
      uid: 'teacher-1',
      name: 'Terry Teacher',
      email: 'terry@yourschool.org',
      photoURL: '',
      role: 'teacher',
    });
    await setDoc(doc(db, 'workspaces', WS, 'projects', 'dept-admin'), {
      id: 'dept-admin',
      name: 'Administration',
      color: '#6366f1',
    });
  });
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync('firebase/firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

beforeEach(async () => {
  await env.clearFirestore();
  await seedWorkspace();
});

afterAll(async () => {
  await env.cleanup();
});

describe('Firestore staff rules', () => {
  it('lets a school teacher read and write an allowlisted task', async () => {
    const db = staff('teacher-1', 'terry@yourschool.org').firestore();
    await assertSucceeds(getDoc(doc(db, 'workspaces', WS, 'settings', 'config')));
    await assertSucceeds(setDoc(doc(db, 'workspaces', WS, 'tasks', 'task-1'), {
      id: 'task-1',
      title: 'Post the duty roster',
      status: 'todo',
      priority: 'medium',
      projectId: 'dept-admin',
      assigneeUid: 'teacher-1',
      dueDate: '2026-12-19',
      tags: ['office'],
      notes: '',
      subtasks: [],
      createdAt: 1,
      updatedBy: 'Terry Teacher',
      recurrence: 'none',
      createdByUid: 'teacher-1',
    }));
  });

  it('rejects a personal Gmail account even when the password is valid', async () => {
    const db = staff('gmail-1', 'person@gmail.com').firestore();
    await assertFails(getDoc(doc(db, 'workspaces', WS, 'tasks', 'task-1')));
    await assertFails(setDoc(doc(db, 'workspaces', WS, 'tasks', 'task-x'), {
      id: 'task-x',
      title: 'Nope',
      status: 'todo',
      priority: 'medium',
      projectId: '',
      assigneeUid: '',
      dueDate: '',
      tags: [],
      notes: '',
      subtasks: [],
      createdAt: 1,
      updatedBy: 'Outsider',
      recurrence: 'none',
      createdByUid: 'gmail-1',
    }));
  });

  it('rejects a task write that includes a field outside the allowlist', async () => {
    const db = staff('teacher-1', 'terry@yourschool.org').firestore();
    await assertFails(setDoc(doc(db, 'workspaces', WS, 'tasks', 'task-extra'), {
      id: 'task-extra',
      title: 'Has extra',
      status: 'todo',
      priority: 'medium',
      projectId: '',
      assigneeUid: '',
      dueDate: '',
      tags: [],
      notes: '',
      subtasks: [],
      createdAt: 1,
      updatedBy: 'Terry Teacher',
      recurrence: 'none',
      createdByUid: 'teacher-1',
      audience: 'families',
    }));
  });

  it('lets an admin delete a department and blocks a teacher from doing so', async () => {
    const teacherDb = staff('teacher-1', 'terry@yourschool.org').firestore();
    const adminDb = staff('admin-1', 'ada@yourschool.org').firestore();
    await assertFails(deleteDoc(doc(teacherDb, 'workspaces', WS, 'projects', 'dept-admin')));
    await assertSucceeds(deleteDoc(doc(adminDb, 'workspaces', WS, 'projects', 'dept-admin')));
  });

  it('lets an admin promote a teacher and keeps adminUids in the same batch', async () => {
    const db = staff('admin-1', 'ada@yourschool.org').firestore();
    const batch = (await import('firebase/firestore')).writeBatch(db);
    batch.update(doc(db, 'workspaces', WS, 'members', 'teacher-1'), { role: 'admin' });
    batch.update(doc(db, 'workspaces', WS, 'settings', 'config'), { adminUids: ['admin-1', 'teacher-1'] });
    await assertSucceeds(batch.commit());
  });

  it('blocks a teacher from changing anyone\'s role', async () => {
    const db = staff('teacher-1', 'terry@yourschool.org').firestore();
    await assertFails(updateDoc(doc(db, 'workspaces', WS, 'members', 'teacher-1'), { role: 'admin' }));
    await assertFails(updateDoc(doc(db, 'workspaces', WS, 'members', 'admin-1'), { role: 'teacher' }));
  });

  it('blocks demoting the last remaining admin', async () => {
    const db = staff('admin-1', 'ada@yourschool.org').firestore();
    const { writeBatch } = await import('firebase/firestore');
    const batch = writeBatch(db);
    batch.update(doc(db, 'workspaces', WS, 'members', 'admin-1'), { role: 'teacher' });
    batch.update(doc(db, 'workspaces', WS, 'settings', 'config'), { adminUids: [] });
    await assertFails(batch.commit());

    await assertFails(updateDoc(doc(db, 'workspaces', WS, 'settings', 'config'), { adminUids: [] }));
  });
});
