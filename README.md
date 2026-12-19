# TaskFlow Pro

A shared task board for school staff. It runs as **one HTML file plus `sw.js`**, talks to Firebase only when you connect a project, and is meant to stay on Firebase's **free Spark plan**.

**New here? Start with [Getting started on Firebase](docs/GETTING-STARTED-FIREBASE.md).** That guide is written for school staff: what to click, what success looks like, and the mistakes that cost people an afternoon. Hosting cost is **$0** if you do not add a billing account. The free limits that matter are listed in that guide.

## Use it on your computer

Install [Node.js 22](https://nodejs.org/) or newer, then:

```bash
npm install
npm run dev
```

Open the local address the terminal prints. Sample departments and tasks load in the browser. **Demo Mode → Preview Staff Sign-In** lets you try an admin or a faculty member without Google.

```bash
npm test
```

That runs the unit tests and the browser tests. The browser tests build the page first. Emulator tests are separate so this command stays fast.

```bash
npm run build
```

Writes the files you can host: `dist/index.html`, `dist/sw.js`, `taskflow-pro.html`, `index.html`, and `sw.js`. Edit files in `src/`, then build again. Do not hand-edit the built HTML or the service worker.

```bash
npm run deploy
```

Publishes the HTML file, `sw.js`, and `firebase/firestore.rules` to the Firebase project named in `.firebaserc`. Sign in first with `npx firebase-tools login` using the school's Google Workspace account. Details are in the getting-started guide.

## How it is put together

TypeScript in `src/` is the source. Vite bundles the board into one self-contained HTML file so a school can host it without a Node server. `sw.js` sits beside that file so the board can open offline after the first visit. Tailwind is built into the HTML file. The Firebase SDK is downloaded only after a web config is available. The repo does not contain a real API key.

Roles are admin and faculty. Admins can delete departments, reset the workspace, and change staff roles. The last admin cannot be demoted. Admin and faculty can archive done tasks and restore them. Only an admin can permanently delete an archived task. The same split is in the Firestore rules. A member saved earlier as `teacher` is treated as faculty. Why those choices were made is in [docs/adr/0001-school-staff-workspace.md](docs/adr/0001-school-staff-workspace.md).

This board is for staff tasks and to-dos.

## Tests

| Command | What it runs |
| --- | --- |
| `npm run test:unit` | Domain tests (filters, dates, roles, calendar, print, service worker policy, escaping, storage) |
| `npm run test:e2e` | Playwright against the built page, including axe |
| `npm test` | Both of the above |
| `npm run test:emulator` | Firestore rules and two-window sync against the Firebase Auth and Firestore emulators |

Browser tests live in `tests/` with their own `package.json`. GitHub Actions runs the fast suite and the emulator suite on pull requests (`.github/workflows/test.yml`). The emulator job needs Java 21. Publishing from GitHub is optional (`.github/workflows/deploy-firebase.yml`). The normal publish path is `npm run deploy` from a school computer.

A push to `master` also publishes the same `index.html` and `sw.js` to GitHub Pages (`.github/workflows/pages.yml`). The project site is `https://crumdev.github.io/taskflow-pro/`. The service worker is registered under `/taskflow-pro/`, so offline open still works on that subpath.

Firebase config is chosen in this order: a config pasted in this browser, then `/__/firebase/init.json` on Firebase Hosting, then a build-time `VITE_FIREBASE_CONFIG` value, then local demo mode. On Firebase Hosting, staff open the site and click **Sign in with Google**. GitHub Pages does not serve `init.json`. To connect that copy, set the repository Actions variable `FIREBASE_WEB_CONFIG` to the web config JSON, for example `{"apiKey":"...","authDomain":"...","projectId":"...","storageBucket":"...","messagingSenderId":"...","appId":"..."}`. The Pages workflow passes that variable into the build. Everyone lands in the shared workspace id `default-school` unless someone changes it in the settings dialog. The allowed-domain box is optional and is not required to sign in.

## Check by hand each release

The emulator cannot finish a real Google sign-in. After `npm run deploy`, open the live `.web.app` site and confirm:

- [ ] The live `.web.app` site offers **Sign in with Google** without pasting a config.
- [ ] The first Google account to open a fresh workspace becomes the admin.
- [ ] A later account, including a personal `@gmail.com` account, sees “Waiting for an admin to approve you” and cannot open the board.
- [ ] An admin can approve that request as faculty or admin, or deny it. A denied person can request access again.
- [ ] Auto-approve is off until an admin turns it on for a trusted domain. A matching school email then skips the queue. A personal account still waits.
- [ ] An admin can promote a faculty member, and the last remaining admin cannot be demoted.
- [ ] A task added in one window appears in a second signed-in window.
- [ ] After one visit, the site still opens with the network turned off.
- [ ] A task with a due date can be added to Google Calendar and downloaded as `.ics`.
- [ ] Print preview shows the current filter grouped by department.
- [ ] Archive done tasks asks for confirmation, shows the count, and moves those tasks to Archived. Restore brings a task back. Only an admin can permanently delete an archived task.
