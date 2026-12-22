# Taskbar

A personal dashboard for study, career, money, health, creative work and daily habits.
Built with React 19, Vite, Firebase (Google sign-in + Firestore) and Capacitor for Android.

## Run it

1. Copy `.env.example` to `.env.local` and fill in your Firebase web keys (`VITE_FIREBASE_*`).
   `.env.local` is ignored by git, so the keys never go to GitHub.
2. Install and start:

```bash
npm install
npm run dev
```

3. Build for the web: `npm run build`. For Android: `npm run build`, then `npx cap sync android`.

On Vercel (or any host), add the same `VITE_FIREBASE_*` values in the project's environment settings.

## Firestore rules

All data lives under `users/{uid}/...`. Your rules should let each person read and write only their own folder, for example:

```
match /users/{uid}/{document=**} {
  allow read, write: if request.auth != null && request.auth.uid == uid;
}
```

## What's inside

- **Today**: greeting, daily quote, countdowns, today's tasks and reminders, week planner, points, levels, badges, streak calendar
- **Ctrl + K search**: jump to any page, find saved items, or add a task
- **Study**: learning topics, assessments, study sessions with a focus timer, goals
- **Career**: applications with a job board and follow-up reminders, saved jobs, resumes, interviews, projects
- **Money**: expenses with categories, budgets per category, charts, filters, CSV download; My Cards (last 4 digits only) with bill reminders; savings goals; lend and borrow
- **Productivity**: to-do with repeat tasks, quick notes (pin, colours, checklists), reminders, reports
- **Health**: mood, sleep and weight log, medicine and birthday reminders, water with reminders, activities
- **Challenges**: 21-day challenge (strict: a missed day restarts), daily checklist, EMI and payment reminders
- **Creative**: YouTube and Story studios (ideas box and flow board), creative calendar
- **Settings**: themes, light mode, backgrounds, PIN lock (waits after too many wrong tries), backup download
- **Sidebar**: star pages to pin them in Favourites
- **Android widget**: "Taskbar Today" on the home screen (tasks, water, 21-day challenge). After changing the web app, run `npm run build` then `npx cap sync android` before building the Android app

Data is cached on the device, so the app opens offline and syncs when you are back online.
