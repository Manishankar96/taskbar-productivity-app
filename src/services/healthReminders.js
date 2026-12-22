// Phone reminders for medicines (daily) and birthdays (yearly).

import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

const SOURCE = "taskbar-health";
const ID_BASE = 500000000;

function idFor(key) {
  let hash = 2166136261;
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return ID_BASE + (hash % 100000000);
}

let queue = Promise.resolve();

export function syncHealthReminders(medicines = [], birthdays = []) {
  if (!Capacitor.isNativePlatform()) return Promise.resolve("browser");
  queue = queue
    .catch(() => {})
    .then(async () => {
      const permission = await LocalNotifications.checkPermissions();
      if (permission.display !== "granted") return "no-permission";
      const { notifications: pending } = await LocalNotifications.getPending();
      const ours = pending.filter((n) => n.extra?.source === SOURCE);
      if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) });

      const meds = medicines
        .filter((m) => m.active !== false)
        .flatMap((m) =>
          (m.times || []).filter((t) => /^\d{2}:\d{2}$/.test(t)).map((time) => {
            const [hour, minute] = time.split(":").map(Number);
            return {
              id: idFor(`med:${m.id}:${time}`),
              title: `💊 ${m.name}`,
              body: m.dose ? `Take ${m.dose} now.` : "Time for your medicine.",
              schedule: { on: { hour, minute }, allowWhileIdle: true },
              extra: { source: SOURCE },
            };
          })
        );

      const bdays = birthdays
        .filter((b) => /^\d{2}-\d{2}$/.test(b.monthDay || ""))
        .map((b) => {
          const [month, day] = b.monthDay.split("-").map(Number);
          return {
            id: idFor(`bday:${b.id}`),
            title: `🎂 ${b.name}'s birthday today`,
            body: "Send your wishes!",
            schedule: { on: { month, day, hour: 9, minute: 0 }, allowWhileIdle: true },
            extra: { source: SOURCE },
          };
        });

      const notifications = [...meds, ...bdays];
      if (notifications.length) await LocalNotifications.schedule({ notifications });
      return `scheduled:${notifications.length}`;
    })
    .catch((error) => {
      console.error("Health reminders failed:", error);
      return "error";
    });
  return queue;
}

export async function enableHealthReminders() {
  if (!Capacitor.isNativePlatform()) return false;
  const result = await LocalNotifications.requestPermissions();
  return result.display === "granted";
}

// Days until the next birthday (0 = today).
export function daysToBirthday(monthDay, from = new Date()) {
  const [month, day] = String(monthDay).split("-").map(Number);
  if (!month || !day) return Infinity;
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  let next = new Date(from.getFullYear(), month - 1, day);
  if (next < start) next = new Date(from.getFullYear() + 1, month - 1, day);
  return Math.round((next - start) / 86400000);
}
