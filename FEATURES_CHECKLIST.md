# Taskbar – Feature Checklist

Status: ✅ Steps 1–6 done on branch `premium-upgrade`. Open items are listed as unticked boxes below.

Build order: 1) cleanup and fixes ✅ → 2) premium Spider-Man style → 3) money and cards → 4) studios → 5) 21-day challenge → 6) other features.

Tick a box `[x]` when a feature is done.

---

## 1. 🔒 Safety & fixes (do first)

- [x] Move Firebase keys into `.env.local` (not on GitHub) and add them in Vercel settings
- [ ] Check Firebase rules: only you can see your own data
- [ ] Restrict the Firebase API key to your website and Android app
- [x] Remove the Firestore test that runs on every unlock
- [x] Load pages only when opened (app opens faster)
- [x] Make big files smaller – tab icon now uses a 64 KB copy (`icon-192.png`); your `icon.png` and `profile-video.mp4` are unchanged (making the video smaller needs a video tool such as ffmpeg)
- [x] Stronger PIN protection (lock after many wrong tries)
- [x] Clean up the 3 duplicate data files into one
- [x] Remove 14 unused files and merge copied helpers (dates, money, IDs) into `utils/calculations.js`
- [x] Merge repeated Career components (StatCard, FormField) → in styling step
- [x] Make the app work offline
- [x] Update the README

## 2. 🎨 Styling

- [x] Split the big `App.css` into 12 ordered files in `src/styles/app/` (looks exactly the same)
- [ ] Make all colors follow the theme (partly: new parts and charts do; some old styles still use fixed red)
- [x] Light mode – Settings > Appearance > Light Mode (dark Spider-Man look stays the default)
- [x] Nice loading screens
- [x] Friendly empty pages with an "Add" button
- [x] Charts use theme colors (Home, Reports and Health charts too)
- [x] Shorter sidebar (star pages into Favourites, one "Creative" group, groups open only when needed)

## 3. 💰 Money / Expenses

### Categories
- [x] Easy categories: ranked list showing where money goes most (biggest first, with icon, color and %)
- [x] Add your own categories (Petrol, Gym, Gifts…) with emoji

### Budget
- [x] Budget for each category with progress bar
- [x] Warning at 80% (yellow) and 100% (red)

### 💳 My Cards (4 credit cards)
- [x] Card looks like a real credit card (bank, color, chip, last 4 digits, Visa / Mastercard / RuPay)
- [x] Each card shows limit, used and left
- [x] "Paid with" card when adding an expense → amount comes off that card (in app only)
- [x] "Bill paid" button → card balance goes back up
- [x] Bill date reminder: how much to pay and by when
- [x] Reminder 3 days before due date and on due date
- [x] Save only last 4 digits (never full number, CVV or expiry)

### More money features
- [x] Payment method: Cash, UPI, Card, Bank
- [x] Spending charts (pie by category, this month vs last month, daily line)
- [x] Search and filter expenses
- [x] Savings goals with progress bar
- [x] Lend / borrow tracker
- [x] Bill reminders (electricity, Netflix…)
- [x] Money summary card (income, spent, saved %)
- [x] Quick add buttons (Tea ₹20, Food ₹150…)
- [x] Download monthly report (Excel / CSV)

## 4. 🎬 YouTube Studio (simple: only ideas + flow)

- [x] Ideas box: write a one-line idea, pick channel 1 / 2 / 3, tap "Start"
- [x] Video flow: Idea → Voice-over → Editing → Ready → Published
- [x] Column board, tap card to move to next step
- [x] Date of each step saved by itself
- [x] Alert: "Video stuck in Editing for 5 days"
- [x] Alert: "Nothing ready to publish this week"

## 5. 📖 Story Studio (simple: only ideas + flow)

- [x] Ideas box: write a one-line story idea
- [x] Story flow (steps to be decided – see questions below)
- [x] Column board, tap card to move to next step
- [x] Date of each step saved by itself
- [x] "Story → Video" button: finished story becomes a new video idea

Story steps: kept all 6 (Idea, Started, In Progress, Completed, Ready to Publish, Published).

**Not adding:** titles, tags, descriptions, scripts, earnings, views, characters.

## 6. 🔥 21-day challenge

- [x] Start a challenge: name, emoji, color, daily tasks, start date
- [x] "Day 8 of 21" and progress bar
- [x] 21-box calendar (✅ done, ❌ missed, ⬜ coming)
- [x] Missing a day restarts from Day 1 (strict)
- [x] Streak, badges at Day 7 / 14 / 21, confetti on Day 21
- [x] Daily reminder at your chosen time
- [x] Results and past challenges, "Do it again" button

## 7. 🏠 Other features

- [x] Today page: all of today's tasks, reminders, study and interviews in one list
- [x] Ctrl+K search to find or add anything quickly
- [x] Morning greeting ("You have 3 tasks today")
- [x] Job board: Saved → Applied → Interview → Offer
- [x] Job follow-up reminder
- [x] Streak calendar (study, water, activities)
- [x] Focus timer saves a study session by itself
- [x] Repeat tasks (daily / weekly)
- [x] Points, levels and badges
- [x] Confetti when all tasks are done
- [x] Countdown ("Exam in 12 days")
- [x] Week planner
- [x] Notes: pin, colors, checklists
- [x] Sleep tracker, mood tracker, weight tracker (Health page)
- [x] Water reminders (every 1–3 hours between two times, on the Android app)
- [x] Medicine reminders, birthday reminders
- [x] Choose which cards show on Home
- [x] Daily quote (stored in the app)
- [x] Backup: download all data as a file
- [x] Android home-screen widget "Taskbar Today" (tasks, water, 21-day challenge; tap opens the app)
- [x] Learning: one-tap Python Full Stack roadmap (287 topics in 21 skills)
- [x] Speed: Reports opens at once; far fewer Firebase reads
- [x] Phone, tablet and desktop layouts checked on every page

**Not adding:** AI summary or any AI API.

---

## ❓ Questions to answer before starting

1. ~~Story steps~~ → keep all 6 ✅
2. Old fields (editor name, notes, link): remove all, or keep only notes?
3. ~~Cards~~ → add them yourself in My Cards (last 4 digits only) ✅
4. ~~21-day challenge~~ → many at once, Daily Checklist kept separate, 21 days only for now, 5 ready-made challenges ✅
