import { useMemo } from "react";
import { Award, Flame } from "lucide-react";
import { getLocalDateKey } from "../../utils/calculations";
import { isDayDone } from "../../services/challenge21";

const LEVEL_POINTS = 500;
const WEEKS = 12;

function dayOf(value) {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : getLocalDateKey(date);
}

// Points, level, badges and a 12-week activity calendar, all worked out
// from data the app already saves.
export default function ProgressPanel({ todos, sessions, challenges, healthLogs, applications, today }) {
  const stats = useMemo(() => {
    const activity = new Map();
    const bump = (key, n = 1) => key && activity.set(key, (activity.get(key) || 0) + n);

    const doneTodos = todos.filter((t) => t.completed === true);
    doneTodos.forEach((t) => bump(dayOf(t.completedAt) || t.date));

    let studyMinutes = 0;
    sessions.forEach((s) => {
      studyMinutes += Number(s.duration) || 0;
      bump(s.date);
    });

    let challengeDays = 0;
    let finished = 0;
    challenges.forEach((c) => {
      Object.keys(c.checks || {}).forEach((key) => {
        if (isDayDone(c, key)) {
          challengeDays += 1;
          bump(key);
        }
      });
      finished += (c.attempts || []).filter((a) => a.result === "completed").length;
    });

    healthLogs.forEach((l) => bump(l.id));

    const points =
      doneTodos.length * 10 + Math.floor(studyMinutes / 5) + challengeDays * 20 + finished * 200 + healthLogs.length * 5 + applications.length * 15;

    // Current streak: days in a row with any activity (today may still be empty).
    let streak = 0;
    const [y, m, d] = today.split("-").map(Number);
    for (let i = 0; i < 400; i += 1) {
      const key = getLocalDateKey(new Date(y, m - 1, d - i, 12));
      if (activity.get(key)) streak += 1;
      else if (i > 0) break;
    }

    const badges = [
      { emoji: "✅", name: "First task", got: doneTodos.length >= 1 },
      { emoji: "🏅", name: "50 tasks done", got: doneTodos.length >= 50 },
      { emoji: "📚", name: "10 hours study", got: studyMinutes >= 600 },
      { emoji: "🔥", name: "7-day streak", got: streak >= 7 },
      { emoji: "🏆", name: "21-day champion", got: finished >= 1 },
      { emoji: "💪", name: "Health logger (7 days)", got: healthLogs.length >= 7 },
      { emoji: "💼", name: "Job hunter (10 applications)", got: applications.length >= 10 },
    ];

    return { activity, points, streak, badges, studyMinutes };
  }, [todos, sessions, challenges, healthLogs, applications, today]);

  const level = Math.floor(stats.points / LEVEL_POINTS) + 1;
  const into = stats.points % LEVEL_POINTS;

  // Calendar: columns are weeks (Mon..Sun), last column is this week.
  const cells = useMemo(() => {
    const [y, m, d] = today.split("-").map(Number);
    const base = new Date(y, m - 1, d, 12);
    const mondayOffset = (base.getDay() + 6) % 7;
    const start = new Date(y, m - 1, d - mondayOffset - (WEEKS - 1) * 7, 12);
    return Array.from({ length: WEEKS * 7 }, (_, i) => {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12);
      const key = getLocalDateKey(date);
      return { key, count: stats.activity.get(key) || 0, future: key > today };
    });
  }, [today, stats.activity]);

  const levelOf = (count) => (count === 0 ? 0 : count < 2 ? 1 : count < 4 ? 2 : count < 7 ? 3 : 4);

  return (
    <section className="today-card progress-panel">
      <div className="today-card-head">
        <h2>
          <Award size={18} /> Your progress
        </h2>
        <span className="progress-streak">
          <Flame size={14} /> {stats.streak} day streak
        </span>
      </div>

      <div className="progress-level">
        <div className="progress-level-badge">
          <small>LEVEL</small>
          <strong>{level}</strong>
        </div>
        <div className="progress-level-body">
          <p>
            <b>{stats.points.toLocaleString("en-IN")}</b> points · {LEVEL_POINTS - into} to level {level + 1}
          </p>
          <div className="today-progress" aria-hidden="true">
            <span style={{ width: `${(into / LEVEL_POINTS) * 100}%` }} />
          </div>
          <small>Tasks +10 · 5 min study +1 · 21-day day +20 · health log +5 · application +15</small>
        </div>
      </div>

      <div className="progress-badges" aria-label="Badges">
        {stats.badges.map((b) => (
          <span key={b.name} className={b.got ? "is-on" : ""} title={`${b.name}${b.got ? " ✓" : " (locked)"}`}>
            {b.emoji}
          </span>
        ))}
      </div>

      <div className="progress-heat" aria-label={`Activity over the last ${WEEKS} weeks`}>
        {cells.map((c) => (
          <i key={c.key} className={`lv-${c.future ? "x" : levelOf(c.count)}`} title={`${c.key}: ${c.count} done`} />
        ))}
      </div>
      <p className="progress-legend">
        Last {WEEKS} weeks · less <i className="lv-0" /> <i className="lv-1" /> <i className="lv-2" /> <i className="lv-3" /> <i className="lv-4" /> more
      </p>
    </section>
  );
}
