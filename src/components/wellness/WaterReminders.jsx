import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

const KEY = "taskbar-water-reminders";
const SOURCE = "taskbar-water";
const ID_BASE = 600000000;
const EVERY = [
  [60, "1 hour"],
  [90, "1.5 hours"],
  [120, "2 hours"],
  [180, "3 hours"],
];

const defaults = { on: false, every: 120, from: "08:00", to: "22:00" };

function load() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return defaults;
  }
}

const toMinutes = (time) => {
  const [h, m] = String(time).split(":").map(Number);
  return h * 60 + m;
};

// Times between "from" and "to", every N minutes.
export function waterTimes({ every, from, to }) {
  const start = toMinutes(from);
  const end = toMinutes(to);
  const times = [];
  if (!(every > 0) || !(end > start)) return times;
  for (let t = start; t <= end && times.length < 24; t += every) {
    times.push(`${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`);
  }
  return times;
}

async function schedule(settings) {
  if (!Capacitor.isNativePlatform()) return "browser";
  const { notifications: pending } = await LocalNotifications.getPending();
  const ours = pending.filter((n) => n.extra?.source === SOURCE);
  if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) });
  if (!settings.on) return "off";
  const permission = await LocalNotifications.requestPermissions();
  if (permission.display !== "granted") return "no-permission";
  const notifications = waterTimes(settings).map((time, index) => {
    const [hour, minute] = time.split(":").map(Number);
    return {
      id: ID_BASE + index,
      title: "💧 Time to drink water",
      body: "A glass now keeps you fresh.",
      schedule: { on: { hour, minute }, allowWhileIdle: true },
      extra: { source: SOURCE },
    };
  });
  if (notifications.length) await LocalNotifications.schedule({ notifications });
  return `scheduled:${notifications.length}`;
}

export default function WaterReminders() {
  const [settings, setSettings] = useState(load);
  const [status, setStatus] = useState("");
  const native = Capacitor.isNativePlatform();

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(settings));
    schedule(settings)
      .then((result) => setStatus(result === "no-permission" ? "Allow notifications to get reminders." : ""))
      .catch(() => setStatus("Could not set reminders."));
  }, [settings]);

  const times = waterTimes(settings);
  const update = (patch) => setSettings((s) => ({ ...s, ...patch }));

  return (
    <section className="card water-reminders">
      <div className="water-reminders-head">
        <h2>
          <BellRing size={20} /> Water reminders
        </h2>
        <label className="water-switch">
          <input type="checkbox" checked={settings.on} onChange={(e) => update({ on: e.target.checked })} />
          <span>{settings.on ? "On" : "Off"}</span>
        </label>
      </div>

      <div className="water-reminders-grid">
        <label>
          Remind me every
          <select value={settings.every} onChange={(e) => update({ every: Number(e.target.value) })}>
            {EVERY.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          From
          <input type="time" value={settings.from} onChange={(e) => update({ from: e.target.value })} />
        </label>
        <label>
          To
          <input type="time" value={settings.to} onChange={(e) => update({ to: e.target.value })} />
        </label>
      </div>

      <p className="water-reminders-times">
        {times.length ? `${times.length} reminders: ${times.join(", ")}` : "Pick a 'To' time after the 'From' time."}
      </p>
      {!native && <p className="water-reminders-note">Reminders ring on the Android app. Settings are saved on this device.</p>}
      {status && <p className="water-reminders-note" role="status">{status}</p>}
    </section>
  );
}
