import { useEffect } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { useMoneyCollection as useCollection } from "../../services/moneyStore";
import { CHALLENGE_COLLECTION, runStatus } from "../../services/challenge21";
import { getLocalDateKey } from "../../utils/calculations";

const TaskbarWidget = registerPlugin("TaskbarWidget");

export const isWidgetPlatform = () => Capacitor.getPlatform() === "android";

function waterMl(record) {
  const value = Number(record?.consumed ?? record?.consumedMl ?? 0);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

// Builds the short text the Android home-screen widget shows.
export function widgetSummary({ todos, water, challenges }, now = new Date()) {
  const today = getLocalDateKey(now);
  const open = todos
    .filter((t) => t.date && t.date <= today && t.completed !== true)
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));

  const headline = open.length === 0
    ? "All tasks done 🎉"
    : `${open.length} task${open.length === 1 ? "" : "s"} to do`;
  const tasks = open.slice(0, 3).map((t) => `• ${t.title || "Task"}`).join("\n");

  const todayWater = water.find((w) => w.id === today) || water.find((w) => w.date === today);
  const target = Number(todayWater?.target) > 0 ? Number(todayWater.target) : 2500;
  const waterLine = `💧 ${waterMl(todayWater)} / ${target} ml water`;

  const active = challenges.find((c) => c.status === "active" && c.startDate <= today);
  let challenge = "";
  if (active) {
    const status = runStatus(active, today);
    challenge = `🔥 ${active.name || "21-day"}: Day ${status.dayNumber} of 21 · ${status.todayDone ? "done ✓" : "not done"}`;
  }

  const updated = `Updated ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  return { headline, tasks, water: waterLine, challenge, updated };
}

function Sync() {
  const [todos] = useCollection("todoList");
  const [water] = useCollection("water");
  const [challenges] = useCollection(CHALLENGE_COLLECTION);

  useEffect(() => {
    const timer = setTimeout(() => {
      TaskbarWidget.update(widgetSummary({ todos, water, challenges })).catch(() => {});
    }, 800);
    return () => clearTimeout(timer);
  }, [todos, water, challenges]);

  return null;
}

// Mounted once in the app. Does nothing outside the Android app.
export default function HomeWidgetSync() {
  return isWidgetPlatform() ? <Sync /> : null;
}
