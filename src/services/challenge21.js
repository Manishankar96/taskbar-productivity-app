// 21-day challenge rules.
// A day counts only when every task is ticked.
// Missing a day restarts the challenge from Day 1 (strict).

import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { getLocalDateKey } from "../utils/calculations";

export const CHALLENGE_COLLECTION = "challenges21";
export const CHALLENGE_DAYS = 21;
export const BADGES = [
  { day: 7, emoji: "🥉", name: "1 week" },
  { day: 14, emoji: "🥈", name: "2 weeks" },
  { day: 21, emoji: "🏆", name: "21 days" },
];

export const CHALLENGE_COLORS = ["#e2231a", "#2563eb", "#16a34a", "#f59e0b", "#9333ea", "#db2777", "#0891b2"];
export const CHALLENGE_EMOJIS = ["🔥", "💪", "📚", "🧘", "🏃", "🥗", "💧", "⏰", "📵", "✍️", "🚭", "💤"];

export const TEMPLATES = [
  { name: "No sugar", emoji: "🥗", tasks: ["No sweets or sugar drinks"] },
  { name: "Wake up early", emoji: "⏰", tasks: ["Wake up before 6:00", "No phone for first 30 min"] },
  { name: "Read daily", emoji: "📚", tasks: ["Read 10 pages"] },
  { name: "Daily workout", emoji: "💪", tasks: ["30 min exercise", "Drink 3 litres water"] },
  { name: "Less phone", emoji: "📵", tasks: ["Under 2 hours social media", "No phone in bed"] },
];

export const dayKey = getLocalDateKey;

export function parseKey(key) {
  const [y, m, d] = String(key).split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(key, amount) {
  const date = parseKey(key);
  date.setDate(date.getDate() + amount);
  return dayKey(date);
}

export function daysBetween(fromKey, toKey) {
  return Math.round((parseKey(toKey) - parseKey(fromKey)) / 86400000);
}

export function isDayDone(challenge, key) {
  const ticked = challenge.checks?.[key] || [];
  const tasks = challenge.tasks || [];
  return tasks.length > 0 && tasks.every((task) => ticked.includes(task.id));
}

// Where the current run stands today.
export function runStatus(challenge, today = dayKey()) {
  const start = challenge.startDate;
  let doneDays = 0;
  let missedOn = "";

  for (let i = 0; i < CHALLENGE_DAYS; i += 1) {
    const key = addDays(start, i);
    if (key > today) break;
    if (isDayDone(challenge, key)) {
      doneDays += 1;
    } else if (key < today) {
      missedOn = key;
      break;
    } else {
      break; // today, not finished yet
    }
  }

  const dayNumber = Math.min(CHALLENGE_DAYS, daysBetween(start, today) + 1);
  return {
    dayNumber,
    doneDays,
    missedOn,
    todayDone: isDayDone(challenge, today),
    finished: doneDays >= CHALLENGE_DAYS,
    badges: BADGES.filter((badge) => doneDays >= badge.day),
  };
}

// The record to save when a day was missed: start again today.
export function restartAfterMiss(challenge, missedOn, doneDays, today = dayKey()) {
  return {
    ...challenge,
    startDate: today,
    checks: {},
    restarts: (challenge.restarts || 0) + 1,
    attempts: [
      ...(challenge.attempts || []),
      { start: challenge.startDate, end: missedOn, days: doneDays, result: "missed" },
    ],
  };
}

export function finishChallenge(challenge, today = dayKey()) {
  return {
    ...challenge,
    status: "completed",
    completedAt: today,
    attempts: [
      ...(challenge.attempts || []),
      { start: challenge.startDate, end: today, days: CHALLENGE_DAYS, result: "completed" },
    ],
  };
}

export function startAgain(challenge, today = dayKey()) {
  return { ...challenge, status: "active", startDate: today, checks: {}, completedAt: "" };
}

export function bestRun(challenge) {
  return Math.max(0, ...(challenge.attempts || []).map((a) => a.days || 0));
}

/* ---------- DAILY PHONE REMINDER ---------- */

const SOURCE = "taskbar-21day";
const ID_BASE = 400000000;

function idFor(key) {
  let hash = 2166136261;
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return ID_BASE + (hash % 100000000);
}

let queue = Promise.resolve();

export function syncChallengeReminders(challenges) {
  if (!Capacitor.isNativePlatform()) return Promise.resolve("browser");
  queue = queue
    .catch(() => {})
    .then(async () => {
      const permission = await LocalNotifications.checkPermissions();
      if (permission.display !== "granted") return "no-permission";
      const { notifications: pending } = await LocalNotifications.getPending();
      const ours = pending.filter((n) => n.extra?.source === SOURCE);
      if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) });
      const notifications = challenges
        .filter((c) => c.status === "active" && /^\d{2}:\d{2}$/.test(c.reminderTime || ""))
        .map((c) => {
          const [hour, minute] = c.reminderTime.split(":").map(Number);
          return {
            id: idFor(c.id),
            title: `${c.emoji || "🔥"} ${c.name}`,
            body: "Don't break the chain! Tick today's tasks.",
            schedule: { on: { hour, minute }, allowWhileIdle: true },
            extra: { source: SOURCE },
          };
        });
      if (notifications.length) await LocalNotifications.schedule({ notifications });
      return `scheduled:${notifications.length}`;
    })
    .catch((error) => {
      console.error("21-day reminders failed:", error);
      return "error";
    });
  return queue;
}

export async function enableChallengeReminders() {
  if (!Capacitor.isNativePlatform()) return false;
  const result = await LocalNotifications.requestPermissions();
  return result.display === "granted";
}
