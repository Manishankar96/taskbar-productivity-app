// Download all of your Taskbar data as one JSON file.

import { getItemsFromFirestore } from "../firebase/firestore";
import { getLocalDateKey } from "../utils/calculations";

export const BACKUP_COLLECTIONS = [
  // study
  "topics", "goals", "assessments", "studySessions", "streak",
  // wellness
  "diet", "water", "screenTime", "activities",
  // productivity
  "todoList", "quickNotes", "dailyTargets", "reminders", "recurringTasks", "dailyReports",
  // career
  "jobPreparation", "applications", "savedJobs", "resumes", "interviews", "projects",
  // money
  "income", "expenses", "budget", "creditCards", "cardPayments", "expenseCategories",
  "categoryBudgets", "savingsGoals", "lendBorrow",
  // creative
  "creativeVideos", "creativeStories", "creativeSettings", "creativeCalendarEvents",
  // challenges
  "challenges21", "challengeSettings", "challengeDays", "challengePayments",
  // other
  "countdowns", "profile", "settings",
];

export async function buildBackup() {
  const data = {};
  let count = 0;
  for (const name of BACKUP_COLLECTIONS) {
    try {
      const items = await getItemsFromFirestore(name);
      if (items.length) {
        data[name] = items;
        count += items.length;
      }
    } catch (error) {
      console.warn(`Backup skipped ${name}:`, error);
    }
  }
  return { app: "Taskbar", version: 1, exportedAt: new Date().toISOString(), count, data };
}

export async function downloadBackup() {
  const backup = await buildBackup();
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `taskbar-backup-${getLocalDateKey()}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return backup.count;
}
