# ADR 0001: School staff workspace

## Context

TaskFlow is a shared task board for a school. It has to stay cheap to host, usable on a phone, and careful with student information. The earlier file was one HTML page with a script that did not parse. The school also asked for TypeScript, tests that fail before the fix, and Firebase on the free Spark plan under the school's own Google Workspace account.

## Decisions

**Author in TypeScript and ship one HTML file.** Source lives in `src/`. `npm run build` uses Vite and `vite-plugin-singlefile` to write `dist/index.html`, then copies that file to `taskflow-pro.html` and `index.html`. The page does not need a server at runtime. Firebase is still loaded from Google's CDN only after someone pastes a config, so a computer with no network can use the local demo.

**Firebase Hosting + Firestore + Google sign-in on Spark is the primary host.** The Firebase project should be created while signed in with the school's Google Workspace account, with no billing account attached. GitHub Pages can serve the same HTML file, but it is optional. Setup steps for non-technical staff are in `docs/GETTING-STARTED-FIREBASE.md`.

**Three roles: admin, teacher, and parent.** With nobody signed in, the person at the computer can use the local demo. That is not a security boundary. After Google sign-in, the first person to create the workspace settings document is the admin. Later people start as teachers. Parents only receive tasks whose audience is `families`. Admins alone can delete departments, reset the workspace config, and change roles. Firestore rules repeat those limits. The in-app control to change another person's role is not built yet; an admin sets `role` on that person's member document in the Firestore console.

**Do not store student records.** Tasks have no student name, student ID, birthdate, or phone field. Import drops those keys if a backup contains them. A short warning appears when notes look like a Social Security number, a "student ID", or a date of birth. Sample tasks are fictional staff work. IEP appears only as a staff calendar reminder and tells people not to type a student's name.

**English and Spanish.** One catalog in `src/domain/i18n.ts`. The header button switches the language and remembers it on this computer. The Spanish text is a usable first pass, not a reviewed translation.

**Offline.** The board always has a copy in memory. `localStorage` is wrapped so a blocked browser does not throw. When Firebase is connected, Firestore is opened with the persistent local cache so a signed-in tab can keep showing data through a short outage. A separate service worker is not shipped: a worker has to be its own file, and the deploy target is one HTML file.

**Accessibility.** The shell uses real buttons, labels, and dialogs. Automated checks use axe-core with the WCAG 2.0, 2.1, and 2.2 A/AA tags. axe does not cover every WCAG 2.2 criterion. Touch targets for icon buttons are 44px. On a phone, the header scrolls instead of covering the menu button, and a parent sign-in opens the list rather than the board.

## Deferred

- An in-app picker for an admin to change someone from teacher to parent.
- A reviewed Spanish translation, and any language beyond English and Spanish.
- A service worker for opening the file with no network at all after the first visit.
- "Add to Google Calendar" and an `.ics` download.
- A print stylesheet for a staff briefing.
- Automated tests against a real Firebase project. The owner still needs to try sign-in, domain rejection, and two-window sync by hand.
