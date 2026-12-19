const SAFE_DOMAIN = /^[a-z0-9.-]+\.[a-z]{2,}$/;

/**
 * Firestore rules for a staff workspace.
 * Admins and teachers may read and write tasks. The domain is interpolated
 * only after it matches a hostname pattern.
 */
export function firestoreRulesForDomain(domain: string): string {
  const normalized = domain.trim().toLowerCase();
  const safe = SAFE_DOMAIN.test(normalized) ? normalized : 'yourschool.org';
  const escaped = safe.replace(/\./g, '\\\\.');

  return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() {
      return request.auth != null
        && request.auth.token.email_verified == true
        && request.auth.token.email.matches('.*@${escaped}$');
    }

    function settingsPath(ws) {
      return /databases/$(database)/documents/workspaces/$(ws)/settings/config;
    }

    function memberPath(ws) {
      return /databases/$(database)/documents/workspaces/$(ws)/members/$(request.auth.uid);
    }

    function isAdminUid(ws) {
      return signedIn()
        && exists(settingsPath(ws))
        && request.auth.uid in get(settingsPath(ws)).data.adminUids;
    }

    function memberRole(ws) {
      return get(memberPath(ws)).data.role;
    }

    function isStaff(ws) {
      return signedIn()
        && exists(memberPath(ws))
        && (memberRole(ws) == 'admin' || memberRole(ws) == 'teacher');
    }

    function taskFieldsOk() {
      return request.resource.data.keys().hasOnly([
        'id', 'title', 'status', 'priority', 'projectId', 'assigneeUid', 'dueDate',
        'tags', 'notes', 'subtasks', 'createdAt', 'updatedBy', 'recurrence', 'createdByUid'
      ]);
    }

    function memberFieldsOk() {
      return request.resource.data.keys().hasOnly(['uid', 'name', 'email', 'photoURL', 'role'])
        && request.resource.data.role in ['admin', 'teacher']
        && request.resource.data.uid == resource.data.uid;
    }

    function adminUidsAfter(ws) {
      return getAfter(settingsPath(ws)).data.adminUids;
    }

    function roleChangeOk(ws, userId) {
      return request.resource.data.role == resource.data.role
        || (
          isAdminUid(ws)
          && (
            (request.resource.data.role == 'admin' && userId in adminUidsAfter(ws))
            || (
              request.resource.data.role == 'teacher'
              && !(userId in adminUidsAfter(ws))
              && adminUidsAfter(ws).size() >= 1
            )
          )
        );
    }

    match /workspaces/{ws}/settings/{docId} {
      allow read: if signedIn();
      allow create: if signedIn()
        && docId == 'config'
        && request.resource.data.adminUids == [request.auth.uid]
        && request.resource.data.keys().hasOnly(['adminUids'])
        && !exists(settingsPath(ws));
      allow update: if isAdminUid(ws)
        && request.resource.data.keys().hasOnly(['adminUids'])
        && request.resource.data.adminUids is list
        && request.resource.data.adminUids.size() >= 1;
      allow delete: if false;
    }

    match /workspaces/{ws}/members/{userId} {
      allow read: if isStaff(ws) || (signedIn() && request.auth.uid == userId);
      allow create: if signedIn()
        && request.auth.uid == userId
        && request.resource.data.uid == userId
        && request.resource.data.role in ['admin', 'teacher']
        && request.resource.data.keys().hasOnly(['uid', 'name', 'email', 'photoURL', 'role'])
        && (
          (request.resource.data.role == 'admin' && isAdminUid(ws))
          || (request.resource.data.role == 'teacher' && !isAdminUid(ws))
        );
      allow update: if memberFieldsOk()
        && roleChangeOk(ws, userId)
        && (
          isAdminUid(ws)
          || (
            signedIn()
            && request.auth.uid == userId
            && request.resource.data.role == resource.data.role
          )
        );
      allow delete: if isAdminUid(ws);
    }

    match /workspaces/{ws}/projects/{projectId} {
      allow read: if isStaff(ws);
      allow create, update: if isStaff(ws);
      allow delete: if isAdminUid(ws) && exists(memberPath(ws)) && memberRole(ws) == 'admin';
    }

    match /workspaces/{ws}/tasks/{taskId} {
      allow read: if isStaff(ws);
      allow create, update: if isStaff(ws) && taskFieldsOk();
      allow delete: if isStaff(ws);
    }
  }
}
`;
}
