# ADR 0001: School staff workspace

## Context

TaskFlow is a staff task board for a school. It has to stay cheap to host and usable on a phone. The earlier file was one HTML page with a script that did not parse. The school also asked for TypeScript, tests that fail before the fix, and Firebase on the free Spark plan under the school's own Google Workspace account.

## Decisions

**Author in TypeScript and ship one HTML file plus `sw.js`.** Source lives in `src/`. `npm run build` uses Vite and `vite-plugin-singlefile` to write `dist/index.html`, compiles `src/sw.ts` to `dist/sw.js`, then copies those files to `taskflow-pro.html`, `index.html`, and `sw.js`. The page does not need a server at runtime. Firebase is still loaded from Google's CDN only after someone pastes a config, so a computer with no network can use the local demo after the first visit.

**Firebase Hosting + Firestore + Google sign-in on Spark is the primary host.** The Firebase project should be created while signed in with the school's Google Workspace account, with no billing account attached. GitHub Pages can serve the same HTML file and `sw.js`, but it is optional. Setup steps for non-technical staff are in `docs/GETTING-STARTED-FIREBASE.md`.

**Two roles: admin and teacher.** The board is for staff tasks and to-dos. With nobody signed in, the person at the computer can use the local demo. That is not a security boundary. After Google sign-in, the first person to create the workspace settings document is the admin. Later people start as teachers. Admins alone can delete departments, reset the workspace config, and change any staff member between admin and teacher, including themselves. The last remaining admin cannot be demoted. Firestore rules repeat those limits. The interface is English only.

**Offline.** The board always has a copy in memory. `localStorage` is wrapped so a blocked browser does not throw. When Firebase is connected, Firestore is opened with the persistent local cache so a signed-in tab can keep showing data through a short outage. After the first visit, `sw.js` lets the app shell open with no network. The worker prefers the network, waits about 3 seconds, then falls back to the cached copy. It does not intercept Firebase, Google CDN, or sign-in requests.

**Calendar export.** A task with a due date can be added to Google Calendar through Google's prefilled event URL, or downloaded as a one-time `.ics` file. Both are all-day events. There is no calendar sync.

**Print briefing.** Printing shows the current filter as a compact list grouped by department, with title, assignee, due date, status, and the print date. Buttons, menus, and drawers stay off the printed page.

**Automated Firebase checks.** GitHub Actions runs the Firebase Local Emulator Suite for Auth and Firestore. Those tests cover the security rules and two-window sync. Real Google sign-in and domain rejection on the live project are still checked by hand each release.

**Accessibility.** The shell uses real buttons, labels, and dialogs. Automated checks use axe-core with the WCAG 2.0, 2.1, and 2.2 A/AA tags. axe does not cover every WCAG 2.2 criterion. Touch targets for icon buttons are 44px. On a phone, the header scrolls instead of covering the menu button.
