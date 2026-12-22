# Taskbar – Feature Checklist

Status: 🚧 Step 1 of 6 done (cleanup and fixes). Work happens on branch `premium-upgrade`.

Build order: 1) cleanup and fixes ✅ → 2) premium Spider-Man style → 3) money and cards → 4) studios → 5) 21-day challenge → 6) other features.

Tick a box `[x]` when a feature is done.

---

## 1. 🔒 Safety & fixes (do first)

- [x] Move Firebase keys into `.env.local` (not on GitHub) and add them in Vercel settings
- [ ] Check Firebase rules: only you can see your own data
- [ ] Restrict the Firebase API key to your website and Android app
- [x] Remove the Firestore test that runs on every unlock
- [x] Load pages only when opened (app opens faster)
- [ ] Make big files smaller (`profile-video.mp4`, `icon.png`)
- [ ] Stronger PIN protection (lock after many wrong tries)
- [x] Clean up the 3 duplicate data files into one
- [x] Remove 14 unused files and merge copied helpers (dates, money, IDs) into `utils/calculations.js`
- [ ] Merge repeated Career components (StatCard, FormField) → in styling step
- [ ] Make the app work offline
- [ ] Update the README

## 2. 🎨 Styling

- [ ] Split the big `App.css` into small files per page
- [ ] Make all colors follow the theme
- [ ] Light mode
- [ ] Nice loading screens
- [ ] Friendly empty pages with an "Add" button
- [ ] Charts use theme colors
- [ ] Shorter sidebar (pin favourites, one "Creative" group)

## 3. 💰 Money / Expenses

### Categories
- [ ] Easy categories: ranked list showing where money goes most (biggest first, with icon, color and %)
- [ ] Add your own categories (Petrol, Gym, Gifts…) with emoji

### Budget
- [ ] Budget for each category with progress bar
- [ ] Warning at 80% (yellow) and 100% (red)

### 💳 My Cards (4 credit cards)
- [ ] Card looks like a real credit card (bank, color, chip, last 4 digits, Visa / Mastercard / RuPay)
- [ ] Each card shows limit, used and left
- [ ] "Paid with" card when adding an expense → amount comes off that card (in app only)
- [ ] "Bill paid" button → card balance goes back up
- [ ] Bill date reminder: how much to pay and by when
- [ ] Reminder 3 days before due date and on due date
- [ ] Save only last 4 digits (never full number, CVV or expiry)

### More money features
- [ ] Payment method: Cash, UPI, Card, Bank
- [ ] Spending charts (pie by category, this month vs last month, daily line)
- [ ] Search and filter expenses
- [ ] Savings goals with progress bar
- [ ] Lend / borrow tracker
- [ ] Bill reminders (electricity, Netflix…)
- [ ] Money summary card (income, spent, saved %)
- [ ] Quick add buttons (Tea ₹20, Food ₹150…)
- [ ] Download monthly report (Excel / CSV)

## 4. 🎬 YouTube Studio (simple: only ideas + flow)

- [ ] Ideas box: write a one-line idea, pick channel 1 / 2 / 3, tap "Start"
- [ ] Video flow: Idea → Voice-over → Editing → Ready → Published
- [ ] Column board, tap card to move to next step
- [ ] Date of each step saved by itself
- [ ] Alert: "Video stuck in Editing for 5 days"
- [ ] Alert: "Nothing ready to publish this week"

## 5. 📖 Story Studio (simple: only ideas + flow)

- [ ] Ideas box: write a one-line story idea
- [ ] Story flow (steps to be decided – see questions below)
- [ ] Column board, tap card to move to next step
- [ ] Date of each step saved by itself
- [ ] "Story → Video" button: finished story becomes a new video idea

Story steps: keep all 6 (Idea, Started, In Progress, Completed, Ready to Publish, Published).

**Not adding:** titles, tags, descriptions, scripts, earnings, views, characters.

## 6. 🔥 21-day challenge

- [ ] Start a challenge: name, emoji, color, daily tasks, start date
- [ ] "Day 8 of 21" and progress bar
- [ ] 21-box calendar (✅ done, ❌ missed, ⬜ coming)
- [ ] Missing a day restarts from Day 1 (strict)
- [ ] Streak, badges at Day 7 / 14 / 21, confetti on Day 21
- [ ] Daily reminder at your chosen time
- [ ] Results and past challenges, "Do it again" button

## 7. 🏠 Other features

- [ ] Today page: all of today's tasks, reminders, study and interviews in one list
- [ ] Ctrl+K search to find or add anything quickly
- [ ] Morning greeting ("You have 3 tasks today")
- [ ] Job board: Saved → Applied → Interview → Offer
- [ ] Job follow-up reminder
- [ ] Streak calendar (study, water, activities)
- [ ] Focus timer saves a study session by itself
- [ ] Repeat tasks (daily / weekly)
- [ ] Points, levels and badges
- [ ] Confetti when all tasks are done
- [ ] Countdown ("Exam in 12 days")
- [ ] Week planner
- [ ] Notes: pin, colors, checklists
- [ ] Water reminders, sleep tracker, mood tracker, weight tracker
- [ ] Medicine reminders, birthday reminders
- [ ] Choose which cards show on Home
- [ ] Daily quote (stored in the app)
- [ ] Backup: download all data as a file
- [ ] Android home-screen widget

**Not adding:** AI summary or any AI API.

---

## ❓ Questions to answer before starting

1. ~~Story steps~~ → keep all 6 ✅
2. Old fields (editor name, notes, link): remove all, or keep only notes?
3. Cards: send card details (no full number), or add them yourself in the app?
4. 21-day challenge: one at a time or many? Keep the Daily Checklist separate? Also allow 7 / 30 / 60 days? Ready-made challenges?
