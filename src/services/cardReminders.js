// Phone notifications for credit card bills.
// On the bill date: how much to pay and by when.
// Then 3 days before the due date, and on the due date.

import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { formatCurrency } from "../utils/calculations";
import {
  cardLabel,
  cardUsage,
  dueDateForBill,
  lastBillDate,
  nextDayOfMonth,
  shortDate,
} from "./moneyStore";

const SOURCE = "taskbar-card-bills";
const ID_BASE = 300000000; // own range, away from other reminders

function atTime(date, hour = 9) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, 0, 0);
}

function idFor(key) {
  let hash = 2166136261;
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return ID_BASE + (hash % 100000000);
}

// All reminders for one card over the next two bills.
export function cardReminderPlan(card, expenses, payments, now = new Date()) {
  const { used } = cardUsage(card, expenses, payments);
  const plan = [];
  const bills = [lastBillDate(card, now)];
  bills.push(nextDayOfMonth(card.billDay, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)));

  for (const bill of bills) {
    const due = dueDateForBill(card, bill);
    const before = new Date(due.getFullYear(), due.getMonth(), due.getDate() - 3);
    const label = cardLabel(card);
    const amount = formatCurrency(used);
    plan.push(
      { key: `${card.id}:bill:${bill.toDateString()}`, at: atTime(bill), title: `💳 ${label} bill: ${amount}`, body: `Pay by ${shortDate(due)}.` },
      { key: `${card.id}:before:${due.toDateString()}`, at: atTime(before), title: `💳 ${label} due in 3 days`, body: `Pay ${amount} by ${shortDate(due)}.` },
      { key: `${card.id}:due:${due.toDateString()}`, at: atTime(due), title: `💳 ${label} bill due today`, body: `Pay ${amount} today to avoid late fees.` }
    );
  }
  return plan.filter((n) => n.at.getTime() > now.getTime());
}

let queue = Promise.resolve();

// Replaces this app's card reminders with a fresh set (Android/iOS app only).
export function syncCardReminders(cards, expenses, payments) {
  if (!Capacitor.isNativePlatform()) return Promise.resolve("browser");
  queue = queue
    .catch(() => {})
    .then(async () => {
      const permission = await LocalNotifications.checkPermissions();
      if (permission.display !== "granted") return "no-permission";
      const { notifications: pending } = await LocalNotifications.getPending();
      const ours = pending.filter((n) => n.extra?.source === SOURCE);
      if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) });
      const notifications = cards
        .filter((card) => card.reminders !== false && card.billDay && card.dueDay)
        .flatMap((card) => cardReminderPlan(card, expenses, payments))
        .map((n) => ({ id: idFor(n.key), title: n.title, body: n.body, schedule: { at: n.at }, extra: { source: SOURCE } }));
      if (notifications.length) await LocalNotifications.schedule({ notifications });
      return `scheduled:${notifications.length}`;
    })
    .catch((error) => {
      console.error("Card reminders failed:", error);
      return "error";
    });
  return queue;
}

export async function enableCardReminders() {
  if (!Capacitor.isNativePlatform()) return false;
  const result = await LocalNotifications.requestPermissions();
  return result.display === "granted";
}
