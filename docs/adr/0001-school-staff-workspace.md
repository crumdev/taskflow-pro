# ADR 0001: School staff workspace

## Context

TaskFlow is a staff task board for a school. It has to stay cheap to host and usable on a phone. The earlier file was one HTML page with a script that did not parse. The school also asked for TypeScript, tests that fail before the fix, and Firebase on the free Spark plan under the school's own Google Workspace account.

## Decisions

**Author in TypeScript and ship one HTML file plus `sw.js`.** Source lives in `src/`. `npm run build` uses Vite and `vite-plugin-singlefile` to write `dist/index.html`, compiles `src/sw.ts` to `dist/sw.js`, then copies those files to `taskflow-pro.html`, `index.html`, and `sw.js`. The page does not need a server at runtime. Firebase is still loaded from Google's CDN only after a web config is available, so a computer with no network can use the local demo after the first visit.

**Firebase Hosting + Firestore + Google sign-in on Spark is the primary host.** The Firebase project should be created while signed in with the school's Google Workspace account, with no billing account attached. On Hosting, the page loads `/__/firebase/init.json` from the site root, so staff do not paste a config. A config saved in the browser still overrides that, then a build-time `VITE_FIREBASE_CONFIG` value, then local demo mode. GitHub Pages is the secondary host: a push to `master` publishes `index.html` and `sw.js` to `https://crumdev.github.io/taskflow-pro/`. Pages can bake the web config from the `FIREBASE_WEB_CONFIG` Actions variable. The shared workspace id defaults to `default-school`. The service worker is scoped to `/taskflow-pro/` and caches `init.json` network-first without turning a failed JSON fetch into the HTML shell. Setup steps for non-technical staff are in `docs/GETTING-STARTED-FIREBASE.md`.

**Two roles: admin and faculty.** The board is for staff tasks and to-dos. With nobody signed in, the person at the computer can use the local demo. That is not a security boundary. After Google sign-in, the first person to create the workspace settings document is the admin. Later people create a pending membership and cannot read or write the board until an admin approves them. Admins can approve a request as faculty or admin, or deny it. A denied person can request access again, which returns them to pending. An admin can turn on auto-approve for a trusted email domain. That setting is off by default. When it is on, a verified sign-in whose auth token email matches that domain becomes faculty without waiting. Everyone else still waits. Only admins can change the setting. The match uses the verified token email, not a name the page sends. Admins alone can delete departments, reset the workspace config, and change any staff member between admin and faculty, including themselves. The last remaining admin cannot be demoted. Firestore rules repeat those limits. A member stored earlier as `teacher` is read as faculty and can still use the board. A member with no status is treated as already approved. The interface is English only.

**Offline.** The board always has a copy in memory. `localStorage` is wrapped so a blocked browser does not throw. When Firebase is connected, Firestore is opened with the persistent local cache so a signed-in tab can keep showing data through a short outage. After the first visit, `sw.js` lets the app shell open with no network. The worker prefers the network, waits about 3 seconds, then falls back to the cached copy. It does not intercept Firebase, Google CDN, or sign-in requests.

**Calendar export.** A task with a due date can be added to Google Calendar through Google's prefilled event URL, or downloaded as a one-time `.ics` file. Both are all-day events. There is no calendar sync.

**Print briefing.** Printing shows the current filter as a compact list grouped by department, with title, assignee, due date, status, and the print date. Buttons, menus, and drawers stay off the printed page.

**Archive done tasks.** Staff can archive one task, or archive every done task on the board after a confirm that shows the count. Bulk archive ignores the current filter, because several smart views hide done tasks. Archived tasks stay in Firestore with `archived`, `archivedAt`, and `archivedBy`, and they leave the board, filters, counts, print view, and calendar exports. Admin and faculty can restore. Only an admin can permanently delete an archived task.

**Automated Firebase checks.** GitHub Actions runs the Firebase Local Emulator Suite for Auth and Firestore. Those tests cover the security rules and two-window sync. Real Google sign-in and domain rejection on the live project are still checked by hand each release.

**Accessibility.** The shell uses real buttons, labels, and dialogs. Automated checks use axe-core with the WCAG 2.0, 2.1, and 2.2 A/AA tags. axe does not cover every WCAG 2.2 criterion. Touch targets for icon buttons are 44px. On a phone, the header scrolls instead of covering the menu button.
