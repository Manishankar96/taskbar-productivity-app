import { useState } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { saveItemToFirestore } from "../../firebase/firestore";
import { getLocalDateKey } from "../../utils/calculations";

// Next 7 days with their tasks. Type in a day to add a task for that day.
export default function WeekPlanner({ todos, today }) {
  const [drafts, setDrafts] = useState({});
  const [error, setError] = useState("");

  const [y, m, d] = today.split("-").map(Number);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(y, m - 1, d + i, 12);
    const key = getLocalDateKey(date);
    return {
      key,
      name: i === 0 ? "Today" : i === 1 ? "Tomorrow" : date.toLocaleDateString("en-IN", { weekday: "short" }),
      label: date.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      tasks: todos.filter((t) => t.date === key),
    };
  });

  async function add(event, key) {
    event.preventDefault();
    const title = (drafts[key] || "").trim();
    if (!title) return;
    const id = String(Date.now());
    try {
      await saveItemToFirestore("todoList", id, { id, title, date: key, completed: false, createdAt: new Date().toISOString() });
      setDrafts((all) => ({ ...all, [key]: "" }));
      setError("");
    } catch (err) {
      setError(err.message || "Could not add the task.");
    }
  }

  return (
    <section className="today-card week-planner">
      <div className="today-card-head">
        <h2>
          <CalendarDays size={18} /> Week planner
        </h2>
      </div>
      {error && <p className="today-error" role="alert">{error}</p>}
      <div className="week-days">
        {days.map((day) => (
          <div key={day.key} className={`week-day ${day.key === today ? "is-today" : ""}`}>
            <header>
              <strong>{day.name}</strong>
              <small>{day.label}</small>
            </header>
            <ul>
              {day.tasks.map((t) => (
                <li key={t.id} className={t.completed ? "is-done" : ""}>
                  {t.title}
                </li>
              ))}
            </ul>
            <form onSubmit={(e) => add(e, day.key)}>
              <input
                value={drafts[day.key] || ""}
                placeholder="Add…"
                aria-label={`Add task for ${day.name}`}
                maxLength={120}
                onChange={(e) => setDrafts((all) => ({ ...all, [day.key]: e.target.value }))}
              />
              <button type="submit" aria-label={`Save task for ${day.name}`}>
                <Plus size={14} />
              </button>
            </form>
          </div>
        ))}
      </div>
    </section>
  );
}
