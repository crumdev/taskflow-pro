# TaskFlow Pro

A shared task board for school staff. It runs as **one HTML file**, talks to Firebase only when you connect a project, and is meant to stay on Firebase's **free Spark plan**.

**New here? Start with [Getting started on Firebase](docs/GETTING-STARTED-FIREBASE.md).** That guide is written for school staff: what to click, what success looks like, and the mistakes that cost people an afternoon. Hosting cost is **$0** if you do not add a billing account. The free limits that matter are listed in that guide.

## Use it on your computer

Install [Node.js 22](https://nodejs.org/) or newer, then:

```bash
npm install
npm run dev
```

Open the local address the terminal prints. Sample departments and tasks load in the browser. **Demo Mode → Preview Staff Sign-In** lets you try an admin, a teacher, or a parent without Google.

```bash
npm test
```

That runs the unit tests and the browser tests. The browser tests build the page first.

```bash
npm run build
```

Writes the page you can host: `dist/index.html`, `taskflow-pro.html`, and `index.html`. Edit files in `src/`, then build again. Do not hand-edit the built HTML.

```bash
npm run deploy
```

Publishes that file and `firebase/firestore.rules` to the Firebase project named in `.firebaserc`. Sign in first with `npx firebase-tools login` using the school's Google Workspace account. Details are in the getting-started guide.

## How it is put together

TypeScript in `src/` is the source. Vite bundles it into one self-contained HTML file so a school can host it without a Node server. Tailwind is built into that file. The Firebase SDK is downloaded only after someone pastes their own web config, so the repo does not contain a real API key.

Roles are admin, teacher, and parent. Parents only see tasks marked for families. The same split is in the Firestore rules. Why those choices were made, and what is not done yet, is in [docs/adr/0001-school-staff-workspace.md](docs/adr/0001-school-staff-workspace.md).

Do not put a student's name, ID, or birthdate in a task. This board is for staff work.

## Tests

| Command | What it runs |
| --- | --- |
| `npm run test:unit` | Domain tests (filters, dates, roles, escaping, storage) |
| `npm run test:e2e` | Playwright against the built page, including axe |
| `npm test` | Both |

Browser tests live in `tests/` with their own `package.json`. GitHub Actions runs both on pull requests (`.github/workflows/test.yml`). Publishing from GitHub is optional (`.github/workflows/deploy-firebase.yml`). The normal publish path is `npm run deploy` from a school computer.
