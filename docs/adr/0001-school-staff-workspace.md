# ADR 0001: School staff workspace

## Context

TaskFlow is a staff task board for a school. It has to stay cheap to host and usable on a phone. The earlier file was one HTML page with a script that did not parse. The school also asked for TypeScript, tests that fail before the fix, and Firebase on the free Spark plan under the school's own Google Workspace account.

## Decisions

**Author in TypeScript and ship one HTML file.** Source lives in `src/`. `npm run build` uses Vite and `vite-plugin-singlefile` to write `dist/index.html`, then copies that file to `taskflow-pro.html` and `index.html`. The page does not need a server at runtime. Firebase is still loaded from Google's CDN only after someone pastes a config, so a computer with no network can use the local demo.

**Firebase Hosting + Firestore + Google sign-in on Spark is the primary host.** The Firebase project should be created while signed in with the school's Google Workspace account, with no billing account attached. GitHub Pages can serve the same HTML file, but it is optional. Setup steps for non-technical staff are in `docs/GETTING-STARTED-FIREBASE.md`.

**Two roles: admin and teacher.** The board is for staff tasks and to-dos. With nobody signed in, the person at the computer can use the local demo. That is not a security boundary. After Google sign-in, the first person to create the workspace settings document is the admin. Later people start as teachers. Admins alone can delete departments and reset the workspace config. Firestore rules repeat those limits. The interface is English only.

**Offline.** The board always has a copy in memory. `localStorage` is wrapped so a blocked browser does not throw. When Firebase is connected, Firestore is opened with the persistent local cache so a signed-in tab can keep showing data through a short outage. A separate service worker is not shipped: a worker has to be its own file, and the deploy target is one HTML file.

**Accessibility.** The shell uses real buttons, labels, and dialogs. Automated checks use axe-core with the WCAG 2.0, 2.1, and 2.2 A/AA tags. axe does not cover every WCAG 2.2 criterion. Touch targets for icon buttons are 44px. On a phone, the header scrolls instead of covering the menu button.

## Deferred

- An in-app picker for an admin to change another staff member between admin and teacher.
- A service worker for opening the file with no network at all after the first visit.
- "Add to Google Calendar" and an `.ics` download.
- A print stylesheet for a staff briefing.
- Automated tests against a real Firebase project. The owner still needs to try sign-in, domain rejection, and two-window sync by hand.
