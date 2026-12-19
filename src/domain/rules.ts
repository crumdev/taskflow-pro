/**
 * Firestore rules for a staff workspace.
 * Later sign-ins stay pending until an admin approves them, unless auto-approve
 * is on and the verified auth email matches the trusted domain.
 * Legacy `teacher` is treated as faculty. A missing status is treated as approved.
 */
export function firestoreRulesForDomain(_domain = 'yourschool.org'): string {
  return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() {
      return request.auth != null
        && request.auth.token.email_verified == true;
    }

    function settingsPath(ws) {
      return /databases/$(database)/documents/workspaces/$(ws)/settings/config;
    }

    function memberPath(ws) {
      return /databases/$(database)/documents/workspaces/$(ws)/members/$(request.auth.uid);
    }

    function memberApproved(data) {
      return !('status' in data) || data.status == 'approved';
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
        && memberApproved(get(memberPath(ws)).data)
        && (memberRole(ws) == 'admin' || memberRole(ws) == 'faculty' || memberRole(ws) == 'teacher');
    }

    function tokenMatchesTrustedDomain(ws) {
      return get(settingsPath(ws)).data.autoApproveDomain == true
        && get(settingsPath(ws)).data.trustedDomain is string
        && get(settingsPath(ws)).data.trustedDomain.matches('[a-z0-9-]+([.][a-z0-9-]+)+')
        && request.auth.token.email.lower().matches('.*@' + get(settingsPath(ws)).data.trustedDomain);
    }

    function taskFieldsOk() {
      return request.resource.data.keys().hasOnly([
        'id', 'title', 'status', 'priority', 'projectId', 'assigneeUid', 'dueDate',
        'tags', 'notes', 'subtasks', 'createdAt', 'updatedBy', 'recurrence', 'createdByUid',
        'archived', 'archivedAt', 'archivedBy'
      ])
        && (
          !('archived' in request.resource.data)
          || request.resource.data.archived is bool
        )
        && (
          !('archivedAt' in request.resource.data)
          || request.resource.data.archivedAt is number
        )
        && (
          !('archivedBy' in request.resource.data)
          || request.resource.data.archivedBy is string
        )
        && (
          !('archived' in request.resource.data)
          || request.resource.data.archived == false
          || (
            request.resource.data.archived == true
            && request.resource.data.archivedAt is number
            && request.resource.data.archivedBy is string
          )
        );
    }

    function memberFieldsOk() {
      return request.resource.data.keys().hasOnly(['uid', 'name', 'email', 'photoURL', 'role', 'status'])
        && request.resource.data.role in ['admin', 'faculty', 'teacher']
        && request.resource.data.uid == resource.data.uid
        && (
          !('status' in request.resource.data)
          || request.resource.data.status in ['pending', 'approved', 'denied']
        );
    }

    function adminUidsAfter(ws) {
      return getAfter(settingsPath(ws)).data.adminUids;
    }

    function roleChangeOk(ws, userId) {
      return request.resource.data.role == resource.data.role
        || (
          resource.data.role == 'teacher'
          && request.resource.data.role == 'faculty'
        )
        || (
          isAdminUid(ws)
          && (
            (request.resource.data.role == 'admin' && userId in adminUidsAfter(ws))
            || (
              request.resource.data.role == 'faculty'
              && !(userId in adminUidsAfter(ws))
              && adminUidsAfter(ws).size() >= 1
            )
          )
        );
    }

    match /workspaces/{ws}/settings/{docId} {
      allow read: if isStaff(ws) || (signedIn() && !exists(memberPath(ws)));
      allow create: if signedIn()
        && docId == 'config'
        && request.resource.data.adminUids == [request.auth.uid]
        && request.resource.data.keys().hasOnly(['adminUids', 'autoApproveDomain', 'trustedDomain'])
        && request.resource.data.autoApproveDomain == false
        && !exists(settingsPath(ws));
      allow update: if isAdminUid(ws)
        && request.resource.data.keys().hasOnly(['adminUids', 'autoApproveDomain', 'trustedDomain'])
        && request.resource.data.adminUids is list
        && request.resource.data.adminUids.size() >= 1
        && (
          !('autoApproveDomain' in request.resource.data)
          || request.resource.data.autoApproveDomain is bool
        )
        && (
          !('trustedDomain' in request.resource.data)
          || request.resource.data.trustedDomain is string
        );
      allow delete: if false;
    }

    match /workspaces/{ws}/members/{userId} {
      allow read: if isStaff(ws) || (signedIn() && request.auth.uid == userId);
      allow create: if signedIn()
        && request.auth.uid == userId
        && request.resource.data.uid == userId
        && request.resource.data.role in ['admin', 'faculty']
        && request.resource.data.keys().hasOnly(['uid', 'name', 'email', 'photoURL', 'role', 'status'])
        && (
          (request.resource.data.role == 'admin' && request.resource.data.status == 'approved' && isAdminUid(ws))
          || (
            request.resource.data.role == 'faculty'
            && request.resource.data.status == 'approved'
            && !isAdminUid(ws)
            && tokenMatchesTrustedDomain(ws)
          )
          || (
            request.resource.data.role == 'faculty'
            && request.resource.data.status == 'pending'
            && exists(settingsPath(ws))
            && !isAdminUid(ws)
          )
        );
      allow update: if memberFieldsOk()
        && roleChangeOk(ws, userId)
        && (
          (
            isAdminUid(ws)
            && isStaff(ws)
          )
          || (
            signedIn()
            && request.auth.uid == userId
            && (
              request.resource.data.role == resource.data.role
              || (resource.data.role == 'teacher' && request.resource.data.role == 'faculty')
            )
            && (
              !('status' in resource.data)
              || !('status' in request.resource.data)
              || request.resource.data.status == resource.data.status
              || (resource.data.status == 'denied' && request.resource.data.status == 'pending')
            )
          )
        );
      allow delete: if isAdminUid(ws) && isStaff(ws);
    }

    match /workspaces/{ws}/projects/{projectId} {
      allow read: if isStaff(ws);
      allow create, update: if isStaff(ws);
      allow delete: if isAdminUid(ws) && isStaff(ws) && memberRole(ws) == 'admin';
    }

    match /workspaces/{ws}/tasks/{taskId} {
      allow read: if isStaff(ws);
      allow create, update: if isStaff(ws) && taskFieldsOk();
      allow delete: if isAdminUid(ws) && isStaff(ws);
    }
  }
}
`;
}
