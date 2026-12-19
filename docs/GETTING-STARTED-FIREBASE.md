# Getting started with TaskFlow on Firebase

This guide is for a school office, not for a software team. It puts TaskFlow on the internet using a free Firebase plan. The site, the shared task list, and Google sign-in are all $0 if you stay on the Spark plan and do not add a credit card.

You will click through the Firebase website. A tech helper at the school (or a patient colleague) runs three commands on a computer. Those steps are marked **Tech helper**.

When you are done, staff open a web address that ends in `.web.app`, click **Sign in with Google**, and see the same tasks. They do not paste a Firebase config. The same board can also be opened at `https://crumdev.github.io/taskflow-pro/`. That GitHub Pages copy uses a baked-in config when the `FIREBASE_WEB_CONFIG` repository variable is set; otherwise it starts in local demo mode.

## What this costs

**$0.** Spark does not ask for a billing account. If the school goes over a free limit, that one feature pauses until the next reset. You are not charged. Do not click **Upgrade**, **Blaze**, or **Modify plan**, and do not attach a credit card.

These are the free limits that matter for a school, from Firebase's own pricing pages as of December 2026. Google changes them. The current list is at [firebase.google.com/pricing](https://firebase.google.com/pricing).

| Piece | Free allowance | What happens if you pass it |
| --- | --- | --- |
| Hosting storage | 10 GB of site files | You cannot publish a new copy until old copies are deleted, or you upgrade |
| Hosting traffic | 10 GB sent to visitors per month | The site can be turned off until the next month |
| Firestore storage | 1 GB of tasks | Writes stop until you are back under the limit or you upgrade |
| Firestore reads | 50,000 per day | Reads pause until the next day (the day resets around midnight Pacific time) |
| Firestore writes | 20,000 per day | Same as reads |
| Firestore deletes | 20,000 per day | Same as reads |
| Firestore download | 10 GB per month | Pauses until the next month |
| Google sign-in | Included | Personal phone-number sign-in is not included. Do not turn that on |

One Firebase project gets one free Firestore database. A normal school task board stays inside these numbers. Do not turn on backups, point-in-time recovery, or text-message sign-in. Those ask you to add billing.

## Before you start

- A Google account that belongs to the school, such as `you@yourschool.org`. Not a personal `@gmail.com` account. The Firebase project should live in the school's Google Workspace.
- The school's email ending, such as `yourschool.org`. You will type it in two places.
- About 45 minutes the first time.
- **Tech helper:** [Node.js 22](https://nodejs.org/) installed. In a terminal, `node -v` should print `v22` or newer.

## 1. Create the Firebase project on the free plan

1. Open a private browser window so you are not signed into a personal Gmail by accident.
2. Go to [console.firebase.google.com](https://console.firebase.google.com/).
3. Look at the round picture in the corner. It must be the school account. If it is a personal Gmail, switch accounts before you continue. A project created under a personal account does not belong to the school.
4. Click **Add project** (or **Create a project**).
5. Name it something staff will recognize, such as `Oakridge TaskFlow`.
6. If it asks about Google Analytics, turn it **off**. TaskFlow does not need it, and turning it off keeps extra visitor data out of the project.
7. Click through until the project exists. Do not add a billing account if a screen offers one.

**What success looks like:** You are on the project home page. The plan says **Spark**. There is no billing account. An **Upgrade** button may be visible. Leave it alone.

**If something else happens:**

- The page asks for a credit card. Cancel. You are being moved to the Blaze plan. Start again and decline billing.
- You cannot see **Add project**. You are probably signed into an account that is not allowed to create projects. Try the school account, or ask the Workspace admin to allow Firebase.

Write down the **Project ID**. It is not always the same as the name you typed. Open the gear icon, **Project settings**, and copy **Project ID**. It looks like `oakridge-taskflow`. You need it in step 3.

## 2. Turn on the database and publishing

### Database

1. In the left menu, open **Build**, then **Firestore Database**.
2. Click **Create database**.
3. If it asks for an edition, choose the standard one.
4. Start in **production mode**. That locks the database until your rules are published. That is what you want.
5. Choose a location close to the school, such as a US region if the school is in the US. **You cannot change this later.**
6. Click **Enable** and wait.

**What success looks like:** An empty database page. No error about billing.

**Do not turn on** backups or point-in-time recovery. Those require a paid plan.

### Publishing (Hosting)

You can open **Build**, then **Hosting**, and click **Get started**. If a wizard tells you to install tools, you can close it. The tech helper publishes the site from the computer in the next step. Opening Hosting once is enough to show it in the menu.

**What success looks like:** The Hosting page loads. It may say you have not published yet. That is fine.

### Sign-in method

Do this before the first real sign-in, so staff are not blocked.

1. Open **Build**, then **Authentication**.
2. Click **Get started** if you see it.
3. Open **Sign-in method**.
4. Click **Google**, turn it **on**, pick a school support email, and save.
5. Open the **Settings** tab (sometimes called **Authorized domains**).
6. `localhost` should already be listed. After the first publish, also confirm these two are listed. Add them if they are missing:
   - `YOUR-PROJECT-ID.web.app`
   - `YOUR-PROJECT-ID.firebaseapp.com`

Leave phone-number sign-in off. It is not free.

**What success looks like:** Google is **Enabled**. The authorized-domain list includes `localhost` and, after step 3, your `.web.app` address.

## 3. Put the page on the internet

**Tech helper.** Everyone else can skip to step 4 after the helper sends you the web address.

1. Install Node.js 22 if `node -v` is older or missing.
2. Open a terminal in this project folder (the folder that contains `package.json`).
3. Run:

   ```bash
   npm install
   ```

4. Open `.firebaserc` in a text editor. Replace `your-school-workspace` with the **Project ID** from step 1. Save.
5. Leave `firebase/firestore.rules` as it is unless a tech helper is changing the approval rules. New sign-ins wait for an admin. The school domain is not hard-coded in that file anymore.

6. In the terminal:

   ```bash
   npx firebase-tools login
   ```

   A browser opens. Sign in with the **same school account** you used in step 1. Then:

   ```bash
   npm run deploy
   ```

   That builds the web page and `sw.js`, then publishes those files and the database rules.

**What success looks like:** The terminal ends with a **Hosting URL** such as `https://oakridge-taskflow.web.app`. Open it. You see TaskFlow, sample tasks, and a **Ready to Sign In** badge. Nothing asks for a credit card.

**If something else happens:**

- `Failed to get Firebase project` or `invalid project id`. The id in `.firebaserc` does not match **Project settings**. Fix it and run `npm run deploy` again.
- `Permission denied` or `HTTP 403`. The Google account in the terminal is not the one that owns the project. Run `npx firebase-tools logout`, then `npx firebase-tools login`, and pick the school account.
- The browser file opened as `file://`. Google sign-in will not work that way. Use the `.web.app` address, or `npm run dev` from step 5.

## 4. Sign in on the live site

Still in the live site (`https://YOUR-PROJECT-ID.web.app`):

1. Confirm Firebase Hosting has a web app. In Firebase, open the gear, **Project settings**, then **Your apps**. If there is no web app, click the `</>` icon, nickname it `TaskFlow web`, and register it. Hosting uses that app to serve `/__/firebase/init.json`.
2. Open the `.web.app` address. Click **Sign in with Google**.
3. Choose the school Google account.

Staff do not paste a config, workspace id, or domain. The site reads the Hosting config, and every browser uses the shared workspace id `default-school`. The domain box in settings is optional.

A pasted config still overrides the automatic one. That is for another school hosting the same files, or for a local emulator check.

GitHub Pages does not serve `/__/firebase/init.json`. To make `https://crumdev.github.io/taskflow-pro/` offer the same sign-in, add a repository Actions variable named `FIREBASE_WEB_CONFIG` whose value is the web config JSON, then let the Pages workflow rebuild. Also add `crumdev.github.io` to Firebase **Authorized domains**.

**What success looks like:** The badge leaves Demo Mode. Your name shows in the header. You are the admin, because you are the first person to sign in. A later account sees the waiting screen until an admin approves it.

**If something else happens:**

- The box still contains `AIzaSyYourApiKeyHere`. That is the blank template. Paste the real config from Project settings.
- A message says this website address is not allowed, or the error mentions `unauthorized-domain`. In TaskFlow's setup window, copy the address shown there. In Firebase, go to **Authentication → Settings → Authorized domains**, click **Add domain**, and paste it. `localhost`, `YOUR-PROJECT-ID.web.app`, and `YOUR-PROJECT-ID.firebaseapp.com` should all be on the list. Then try sign-in again.
- Firestore says **permission denied**. The rules were not published, or this account is still waiting for approval. Publish the rules with `npm run deploy`, then ask an admin to approve the request.
- Two staff members do not see the same tasks. Compare **Shared School Workspace ID** on both computers. New browsers use `default-school`. If someone changed it, they must match. Then sign out and back in.

### How access works

Any verified Google account can sign in and ask to join. The first person to open a fresh workspace becomes the **admin**. Every later person sees **Waiting for an admin to approve you** and cannot read or change tasks until an admin approves them.

An admin uses **Access requests** to approve someone as faculty, approve them as admin, or deny them. A denied person stays locked out. They can press **Request access again**, which puts them back in the pending list.

An admin can turn on **Auto-approve a trusted email domain** and enter the school domain. That setting starts off. When it is on, a verified school email becomes faculty without waiting. A personal account still waits for approval. The database checks the verified sign-in email, not a name typed on the page.

### Who is an admin

The first person to sign in becomes the **admin**. Approved faculty can add and edit tasks. Both see the same staff task list.

An admin can change anyone's role, including their own, from **Staff roles** in the left-hand menu. Faculty do not see that menu. The last remaining admin cannot be changed to faculty until someone else is an admin.

If this workspace was published earlier, some staff may still be stored as `teacher`. TaskFlow treats that value as faculty, so those people can still sign in and use the board. After they sign in, their stored role is rewritten to `faculty`.

TaskFlow is a staff to-do board: schedules, drills, orders, and the work the office shares.

## 5. Try it on your own computer first

**Tech helper**, or anyone who installed Node.js:

```bash
npm install
npm run dev
```

**What success looks like:** A browser opens to a local address (usually `http://localhost:5173`). Sample tasks are on the board. You can click **Demo Mode**, pick a name under **Preview Staff Sign-In**, and see **My Tasks** change. No Firebase project is required for this preview.

`npm test` runs the automated checks. `npm run test:emulator` runs the Firebase emulator checks and needs Java 21. `npm run build` rewrites `taskflow-pro.html` and `sw.js`, which are the files the deploy publishes.

Stop the local site with Ctrl+C in the terminal.

## A good first day

- [ ] Project plan says Spark, and no card is on file.
- [ ] The `.web.app` address opens TaskFlow.
- [ ] The `.web.app` site shows **Sign in with Google** without pasting a config.
- [ ] You can sign in with your school account, and the first account is the admin.
- [ ] A later account sees the waiting screen until an admin approves it.
- [ ] A personal Gmail account can request access and stays locked out until approved.
- [ ] After approval, a second account using the same workspace id sees a task you add.
- [ ] That second account is faculty: they can add a task, and they cannot delete a department.
- [ ] An admin can promote that faculty member from **Staff roles**, and the last admin cannot be demoted.
- [ ] After one visit, the `.web.app` address still opens with the network turned off.
- [ ] A task with a due date can be added to Google Calendar and downloaded as `.ics`.
- [ ] Print preview shows the current filter as a department briefing.
