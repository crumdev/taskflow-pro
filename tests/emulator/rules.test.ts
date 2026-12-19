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
    await setDoc(doc(db, 'workspaces', WS, 'members', 'faculty-1'), {
      uid: 'faculty-1',
      name: 'Terry Faculty',
      email: 'terry@yourschool.org',
      photoURL: '',
      role: 'faculty',
    });
    await setDoc(doc(db, 'workspaces', WS, 'members', 'legacy-1'), {
      uid: 'legacy-1',
      name: 'Lee Legacy',
      email: 'lee@yourschool.org',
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
  it('lets a school faculty member read and write an allowlisted task', async () => {
    const db = staff('faculty-1', 'terry@yourschool.org').firestore();
    await assertSucceeds(getDoc(doc(db, 'workspaces', WS, 'settings', 'config')));
    await assertSucceeds(setDoc(doc(db, 'workspaces', WS, 'tasks', 'task-1'), {
      id: 'task-1',
      title: 'Post the duty roster',
      status: 'todo',
      priority: 'medium',
      projectId: 'dept-admin',
      assigneeUid: 'faculty-1',
      dueDate: '2026-12-19',
      tags: ['office'],
      notes: '',
      subtasks: [],
      createdAt: 1,
      updatedBy: 'Terry Faculty',
      recurrence: 'none',
      createdByUid: 'faculty-1',
    }));
  });

  it('lets a legacy teacher member keep reading and writing tasks', async () => {
    const db = staff('legacy-1', 'lee@yourschool.org').firestore();
    await assertSucceeds(getDoc(doc(db, 'workspaces', WS, 'projects', 'dept-admin')));
    await assertSucceeds(setDoc(doc(db, 'workspaces', WS, 'tasks', 'task-legacy'), {
      id: 'task-legacy',
      title: 'Legacy staff task',
      status: 'todo',
      priority: 'medium',
      projectId: 'dept-admin',
      assigneeUid: 'legacy-1',
      dueDate: '',
      tags: [],
      notes: '',
      subtasks: [],
      createdAt: 1,
      updatedBy: 'Lee Legacy',
      recurrence: 'none',
      createdByUid: 'legacy-1',
    }));
  });

  it('lets a legacy teacher rewrite their own role to faculty', async () => {
    const db = staff('legacy-1', 'lee@yourschool.org').firestore();
    await assertSucceeds(updateDoc(doc(db, 'workspaces', WS, 'members', 'legacy-1'), { role: 'faculty' }));
  });

  it('keeps a personal Gmail account off the board until an admin approves them', async () => {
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
    const db = staff('faculty-1', 'terry@yourschool.org').firestore();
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
      updatedBy: 'Terry Faculty',
      recurrence: 'none',
      createdByUid: 'faculty-1',
      audience: 'families',
    }));
  });

  it('lets faculty archive and restore a task and blocks faculty from deleting it', async () => {
    const facultyDb = staff('faculty-1', 'terry@yourschool.org').firestore();
    const adminDb = staff('admin-1', 'ada@yourschool.org').firestore();
    const taskRef = doc(facultyDb, 'workspaces', WS, 'tasks', 'task-archive');
    await assertSucceeds(setDoc(taskRef, {
      id: 'task-archive',
      title: 'Done drill',
      status: 'done',
      priority: 'medium',
      projectId: 'dept-admin',
      assigneeUid: 'faculty-1',
      dueDate: '',
      tags: [],
      notes: '',
      subtasks: [],
      createdAt: 1,
      updatedBy: 'Terry Faculty',
      recurrence: 'none',
      createdByUid: 'faculty-1',
    }));
    await assertSucceeds(updateDoc(taskRef, {
      archived: true,
      archivedAt: 42,
      archivedBy: 'faculty-1',
    }));
    await assertSucceeds(updateDoc(taskRef, {
      archived: false,
    }));
    await assertFails(deleteDoc(taskRef));
    await assertSucceeds(deleteDoc(doc(adminDb, 'workspaces', WS, 'tasks', 'task-archive')));
  });

  it('rejects archive fields with the wrong types', async () => {
    const db = staff('faculty-1', 'terry@yourschool.org').firestore();
    await assertFails(setDoc(doc(db, 'workspaces', WS, 'tasks', 'task-bad-archive'), {
      id: 'task-bad-archive',
      title: 'Bad archive',
      status: 'done',
      priority: 'medium',
      projectId: '',
      assigneeUid: '',
      dueDate: '',
      tags: [],
      notes: '',
      subtasks: [],
      createdAt: 1,
      updatedBy: 'Terry Faculty',
      recurrence: 'none',
      createdByUid: 'faculty-1',
      archived: 'yes',
      archivedAt: 'soon',
      archivedBy: 12,
    }));
  });

  it('lets an admin delete a department and blocks faculty from doing so', async () => {
    const facultyDb = staff('faculty-1', 'terry@yourschool.org').firestore();
    const adminDb = staff('admin-1', 'ada@yourschool.org').firestore();
    await assertFails(deleteDoc(doc(facultyDb, 'workspaces', WS, 'projects', 'dept-admin')));
    await assertSucceeds(deleteDoc(doc(adminDb, 'workspaces', WS, 'projects', 'dept-admin')));
  });

  it('lets an admin promote faculty and keeps adminUids in the same batch', async () => {
    const db = staff('admin-1', 'ada@yourschool.org').firestore();
    const batch = (await import('firebase/firestore')).writeBatch(db);
    batch.update(doc(db, 'workspaces', WS, 'members', 'faculty-1'), { role: 'admin' });
    batch.update(doc(db, 'workspaces', WS, 'settings', 'config'), { adminUids: ['admin-1', 'faculty-1'] });
    await assertSucceeds(batch.commit());
  });

  it('blocks faculty from changing anyone\'s role', async () => {
    const db = staff('faculty-1', 'terry@yourschool.org').firestore();
    await assertFails(updateDoc(doc(db, 'workspaces', WS, 'members', 'faculty-1'), { role: 'admin' }));
    await assertFails(updateDoc(doc(db, 'workspaces', WS, 'members', 'admin-1'), { role: 'faculty' }));
  });

  it('blocks demoting the last remaining admin', async () => {
    const db = staff('admin-1', 'ada@yourschool.org').firestore();
    const { writeBatch } = await import('firebase/firestore');
    const batch = writeBatch(db);
    batch.update(doc(db, 'workspaces', WS, 'members', 'admin-1'), { role: 'faculty' });
    batch.update(doc(db, 'workspaces', WS, 'settings', 'config'), { adminUids: [] });
    await assertFails(batch.commit());

    await assertFails(updateDoc(doc(db, 'workspaces', WS, 'settings', 'config'), { adminUids: [] }));
  });

  it('lets the first signed-in user create the workspace as an approved admin', async () => {
    await env.clearFirestore();
    const db = staff('first-1', 'first@gmail.com').firestore();
    await assertSucceeds(setDoc(doc(db, 'workspaces', 'fresh', 'settings', 'config'), {
      adminUids: ['first-1'],
      autoApproveDomain: false,
      trustedDomain: '',
    }));
    await assertSucceeds(setDoc(doc(db, 'workspaces', 'fresh', 'members', 'first-1'), {
      uid: 'first-1',
      name: 'First Admin',
      email: 'first@gmail.com',
      photoURL: '',
      role: 'admin',
      status: 'approved',
    }));
  });

  it('locks a pending user out of workspace data', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'workspaces', WS, 'members', 'pending-1'), {
        uid: 'pending-1',
        name: 'Pat Pending',
        email: 'pat@gmail.com',
        photoURL: '',
        role: 'faculty',
        status: 'pending',
      });
    });
    const db = staff('pending-1', 'pat@gmail.com').firestore();
    await assertSucceeds(getDoc(doc(db, 'workspaces', WS, 'members', 'pending-1')));
    await assertFails(getDoc(doc(db, 'workspaces', WS, 'tasks', 'task-1')));
    await assertFails(getDoc(doc(db, 'workspaces', WS, 'projects', 'dept-admin')));
    await assertFails(getDoc(doc(db, 'workspaces', WS, 'settings', 'config')));
    await assertFails(getDoc(doc(db, 'workspaces', WS, 'members', 'admin-1')));
    await assertFails(setDoc(doc(db, 'workspaces', WS, 'tasks', 'task-pending'), {
      id: 'task-pending',
      title: 'Should fail',
      status: 'todo',
      priority: 'medium',
      projectId: '',
      assigneeUid: '',
      dueDate: '',
      tags: [],
      notes: '',
      subtasks: [],
      createdAt: 1,
      updatedBy: 'Pat Pending',
      recurrence: 'none',
      createdByUid: 'pending-1',
    }));
  });

  it('stops a pending user from approving themselves or changing their role', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'workspaces', WS, 'members', 'pending-1'), {
        uid: 'pending-1',
        name: 'Pat Pending',
        email: 'pat@gmail.com',
        photoURL: '',
        role: 'faculty',
        status: 'pending',
      });
    });
    const db = staff('pending-1', 'pat@gmail.com').firestore();
    await assertFails(updateDoc(doc(db, 'workspaces', WS, 'members', 'pending-1'), { status: 'approved' }));
    await assertFails(updateDoc(doc(db, 'workspaces', WS, 'members', 'pending-1'), { role: 'admin' }));
    await assertFails(updateDoc(doc(db, 'workspaces', WS, 'members', 'pending-1'), { status: 'approved', role: 'admin' }));
  });

  it('lets an admin approve a pending user as faculty or admin, and deny them', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await setDoc(doc(db, 'workspaces', WS, 'members', 'pending-1'), {
        uid: 'pending-1',
        name: 'Pat Pending',
        email: 'pat@gmail.com',
        photoURL: '',
        role: 'faculty',
        status: 'pending',
      });
      await setDoc(doc(db, 'workspaces', WS, 'members', 'pending-2'), {
        uid: 'pending-2',
        name: 'Riley Pending',
        email: 'riley@gmail.com',
        photoURL: '',
        role: 'faculty',
        status: 'pending',
      });
    });
    const adminDb = staff('admin-1', 'ada@yourschool.org').firestore();
    await assertSucceeds(updateDoc(doc(adminDb, 'workspaces', WS, 'members', 'pending-1'), {
      status: 'approved',
      role: 'faculty',
    }));
    const { writeBatch } = await import('firebase/firestore');
    const batch = writeBatch(adminDb);
    batch.update(doc(adminDb, 'workspaces', WS, 'members', 'pending-2'), { status: 'approved', role: 'admin' });
    batch.update(doc(adminDb, 'workspaces', WS, 'settings', 'config'), { adminUids: ['admin-1', 'pending-2'] });
    await assertSucceeds(batch.commit());

    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'workspaces', WS, 'members', 'pending-3'), {
        uid: 'pending-3',
        name: 'Deny Me',
        email: 'deny@gmail.com',
        photoURL: '',
        role: 'faculty',
        status: 'pending',
      });
    });
    await assertSucceeds(updateDoc(doc(adminDb, 'workspaces', WS, 'members', 'pending-3'), { status: 'denied' }));
    const deniedDb = staff('pending-3', 'deny@gmail.com').firestore();
    await assertFails(getDoc(doc(deniedDb, 'workspaces', WS, 'tasks', 'task-1')));
  });

  it('auto-approves a matching verified email only when the setting is on', async () => {
    const schoolDb = staff('school-2', 'sam@yourschool.org').firestore();
    await assertSucceeds(setDoc(doc(schoolDb, 'workspaces', WS, 'members', 'school-2'), {
      uid: 'school-2',
      name: 'Sam School',
      email: 'sam@yourschool.org',
      photoURL: '',
      role: 'faculty',
      status: 'pending',
    }));

    await env.withSecurityRulesDisabled(async (context) => {
      await updateDoc(doc(context.firestore(), 'workspaces', WS, 'settings', 'config'), {
        autoApproveDomain: true,
        trustedDomain: 'yourschool.org',
      });
    });
    const autoDb = staff('school-3', 'alex@yourschool.org').firestore();
    await assertSucceeds(setDoc(doc(autoDb, 'workspaces', WS, 'members', 'school-3'), {
      uid: 'school-3',
      name: 'Alex School',
      email: 'alex@yourschool.org',
      photoURL: '',
      role: 'faculty',
      status: 'approved',
    }));
    const gmailDb = staff('gmail-2', 'guest@gmail.com').firestore();
    await assertFails(setDoc(doc(gmailDb, 'workspaces', WS, 'members', 'gmail-2'), {
      uid: 'gmail-2',
      name: 'Guest',
      email: 'guest@gmail.com',
      photoURL: '',
      role: 'faculty',
      status: 'approved',
    }));
    await assertSucceeds(setDoc(doc(gmailDb, 'workspaces', WS, 'members', 'gmail-2'), {
      uid: 'gmail-2',
      name: 'Guest',
      email: 'guest@gmail.com',
      photoURL: '',
      role: 'faculty',
      status: 'pending',
    }));
  });

  it('blocks faculty from changing auto-approve and rejects a spoofed email match', async () => {
    const facultyDb = staff('faculty-1', 'terry@yourschool.org').firestore();
    await assertFails(updateDoc(doc(facultyDb, 'workspaces', WS, 'settings', 'config'), {
      autoApproveDomain: true,
      trustedDomain: 'yourschool.org',
    }));

    await env.withSecurityRulesDisabled(async (context) => {
      await updateDoc(doc(context.firestore(), 'workspaces', WS, 'settings', 'config'), {
        autoApproveDomain: true,
        trustedDomain: 'yourschool.org',
      });
    });
    const spoofDb = staff('spoof-1', 'spoof@gmail.com').firestore();
    await assertFails(setDoc(doc(spoofDb, 'workspaces', WS, 'members', 'spoof-1'), {
      uid: 'spoof-1',
      name: 'Spoof',
      email: 'spoof@yourschool.org',
      photoURL: '',
      role: 'faculty',
      status: 'approved',
    }));
  });
});
