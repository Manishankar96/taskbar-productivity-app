import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, Check, Flame, Plus, RotateCcw, Trash2, Trophy, X } from "lucide-react";
import { deleteMoneyItem as deleteItem, saveMoneyItem as saveItem, newId, useMoneyCollection as useCollection } from "../../services/moneyStore";
import {
  BADGES,
  CHALLENGE_COLLECTION,
  CHALLENGE_COLORS,
  CHALLENGE_DAYS,
  CHALLENGE_EMOJIS,
  TEMPLATES,
  addDays,
  bestRun,
  dayKey,
  enableChallengeReminders,
  finishChallenge,
  isDayDone,
  restartAfterMiss,
  runStatus,
  startAgain,
  syncChallengeReminders,
} from "../../services/challenge21";
import { formatDisplayDate } from "../../utils/calculations";
import { confetti } from "../../utils/confetti";
import "../../styles/TwentyOne.css";

const emptyForm = () => ({
  name: "",
  emoji: "🔥",
  color: CHALLENGE_COLORS[0],
  tasks: [{ id: newId(), label: "" }],
  startDate: dayKey(),
  reminderTime: "20:00",
});

export default function TwentyOneDay() {
  const [challenges, loading] = useCollection(CHALLENGE_COLLECTION);
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [today, setToday] = useState(dayKey);
  const restarting = useRef(new Set());

  useEffect(() => {
    const timer = setInterval(() => setToday(dayKey()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Strict rule: a missed day restarts from Day 1.
  useEffect(() => {
    challenges
      .filter((c) => c.status === "active" && c.startDate <= today)
      .forEach((c) => {
        const status = runStatus(c, today);
        if (!status.missedOn || restarting.current.has(c.id)) return;
        restarting.current.add(c.id);
        saveItem(CHALLENGE_COLLECTION, restartAfterMiss(c, status.missedOn, status.doneDays, today))
          .then(() =>
            setNotice(`${c.emoji} ${c.name}: you missed ${formatDisplayDate(status.missedOn)}. Back to Day 1 — you can do it!`)
          )
          .finally(() => restarting.current.delete(c.id));
      });
  }, [challenges, today]);

  useEffect(() => {
    if (!loading) syncChallengeReminders(challenges);
  }, [challenges, loading]);

  const active = useMemo(() => challenges.filter((c) => c.status !== "completed"), [challenges]);
  const done = useMemo(() => challenges.filter((c) => c.status === "completed"), [challenges]);

  async function toggleTask(challenge, taskId) {
    setError("");
    const ticked = challenge.checks?.[today] || [];
    const nextTicked = ticked.includes(taskId) ? ticked.filter((id) => id !== taskId) : [...ticked, taskId];
    let next = { ...challenge, checks: { ...challenge.checks, [today]: nextTicked } };
    const before = runStatus(challenge, today);
    const after = runStatus(next, today);

    if (after.finished) {
      next = finishChallenge(next, today);
    }

    try {
      await saveItem(CHALLENGE_COLLECTION, next);
      if (after.finished) {
        confetti(160);
        setNotice(`🏆 You finished "${challenge.name}" — 21 days in a row!`);
      } else if (!before.todayDone && after.todayDone) {
        const badge = BADGES.find((b) => b.day === after.doneDays);
        confetti(badge ? 130 : 70);
        setNotice(badge ? `${badge.emoji} Badge unlocked: ${badge.name}!` : `Day ${after.doneDays} done. Keep going!`);
      }
    } catch (err) {
      setError(err.message || "Could not save.");
    }
  }

  async function saveForm(event) {
    event.preventDefault();
    const tasks = form.tasks.map((t) => ({ ...t, label: t.label.trim() })).filter((t) => t.label);
    if (!form.name.trim()) return setError("Give the challenge a name.");
    if (!tasks.length) return setError("Add at least one daily task.");
    if (form.startDate < today) return setError("Start today or on a future day.");
    try {
      await saveItem(CHALLENGE_COLLECTION, {
        ...form,
        name: form.name.trim(),
        tasks,
        status: form.status || "active",
        checks: form.checks || {},
        attempts: form.attempts || [],
        createdAt: form.createdAt || new Date().toISOString(),
      });
      if (form.reminderTime) enableChallengeReminders();
      setForm(null);
      setError("");
      setNotice(form.id ? "Challenge updated." : `${form.emoji} "${form.name.trim()}" starts ${form.startDate === today ? "today" : formatDisplayDate(form.startDate)}!`);
    } catch (err) {
      setError(err.message || "Could not save.");
    }
  }

  function applyTemplate(template) {
    setForm({ ...emptyForm(), name: template.name, emoji: template.emoji, tasks: template.tasks.map((label) => ({ id: newId(), label })) });
  }

  async function remove(challenge) {
    if (!window.confirm(`Delete "${challenge.name}" and its history?`)) return;
    await deleteItem(CHALLENGE_COLLECTION, challenge.id);
  }

  async function again(challenge) {
    await saveItem(CHALLENGE_COLLECTION, startAgain(challenge, today));
    setNotice(`${challenge.emoji} "${challenge.name}" started again. Day 1 is today!`);
  }

  const updateTask = (id, label) => setForm((f) => ({ ...f, tasks: f.tasks.map((t) => (t.id === id ? { ...t, label } : t)) }));

  return (
    <div className="t21">
      <section className="challenge-card t21-intro">
        <div>
          <h2>
            <Flame size={22} aria-hidden="true" /> 21-Day Challenge
          </h2>
          <p>Do every task each day for 21 days. Miss one day and it starts again from Day 1.</p>
        </div>
        <button type="button" className="t21-primary" onClick={() => setForm(emptyForm())}>
          <Plus size={16} /> New challenge
        </button>
      </section>

      {notice && (
        <p className="challenge-message t21-notice" role="status">
          {notice}
          <button type="button" aria-label="Close message" onClick={() => setNotice("")}>
            <X size={14} />
          </button>
        </p>
      )}
      {error && !form && <p className="challenge-error" role="alert">{error}</p>}

      {form && (
        <section className="challenge-card t21-form" aria-labelledby="t21-form-title">
          <h2 id="t21-form-title">{form.id ? "Edit challenge" : "New 21-day challenge"}</h2>
          {!form.id && (
            <div className="t21-templates" aria-label="Ready-made challenges">
              {TEMPLATES.map((t) => (
                <button type="button" key={t.name} onClick={() => applyTemplate(t)}>
                  {t.emoji} {t.name}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={saveForm}>
            <div className="t21-grid">
              <label>
                Name
                <input autoFocus required maxLength={60} value={form.name} placeholder="Example: No sugar" onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </label>
              <label>
                Start date
                <input type="date" min={today} value={form.startDate} disabled={Boolean(form.id)} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
              </label>
              <label>
                Daily reminder (phone)
                <input type="time" value={form.reminderTime} onChange={(e) => setForm({ ...form, reminderTime: e.target.value })} />
              </label>
            </div>

            <div className="t21-pick" role="radiogroup" aria-label="Emoji">
              {CHALLENGE_EMOJIS.map((emoji) => (
                <button type="button" key={emoji} role="radio" aria-checked={form.emoji === emoji} className={form.emoji === emoji ? "is-on" : ""} onClick={() => setForm({ ...form, emoji })}>
                  {emoji}
                </button>
              ))}
            </div>
            <div className="t21-pick" role="radiogroup" aria-label="Colour">
              {CHALLENGE_COLORS.map((color) => (
                <button
                  type="button"
                  key={color}
                  role="radio"
                  aria-checked={form.color === color}
                  aria-label={color}
                  className={`t21-swatch ${form.color === color ? "is-on" : ""}`}
                  style={{ "--swatch": color }}
                  onClick={() => setForm({ ...form, color })}
                />
              ))}
            </div>

            <fieldset className="t21-tasks">
              <legend>Daily tasks (all must be ticked)</legend>
              {form.tasks.map((task, index) => (
                <div key={task.id} className="t21-task-row">
                  <input
                    maxLength={80}
                    value={task.label}
                    placeholder={`Task ${index + 1}`}
                    aria-label={`Task ${index + 1}`}
                    onChange={(e) => updateTask(task.id, e.target.value)}
                  />
                  <button type="button" aria-label={`Remove task ${index + 1}`} disabled={form.tasks.length === 1} onClick={() => setForm({ ...form, tasks: form.tasks.filter((t) => t.id !== task.id) })}>
                    <X size={14} />
                  </button>
                </div>
              ))}
              {form.tasks.length < 8 && (
                <button type="button" className="t21-add-task" onClick={() => setForm({ ...form, tasks: [...form.tasks, { id: newId(), label: "" }] })}>
                  + Add task
                </button>
              )}
            </fieldset>

            {error && <p className="challenge-error" role="alert">{error}</p>}
            <div className="challenge-actions">
              <button type="submit" className="t21-primary">Save challenge</button>
              <button type="button" onClick={() => { setForm(null); setError(""); }}>Cancel</button>
            </div>
          </form>
        </section>
      )}

      {loading && <p role="status">Loading challenges…</p>}
      {!loading && active.length === 0 && !form && (
        <section className="challenge-card t21-empty">
          <p>No challenge running. Pick a ready-made one or make your own.</p>
          <div className="t21-templates">
            {TEMPLATES.map((t) => (
              <button type="button" key={t.name} onClick={() => applyTemplate(t)}>
                {t.emoji} {t.name}
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="t21-list">
        {active.map((c) => (
          <ChallengeCard key={c.id} challenge={c} today={today} onToggle={toggleTask} onEdit={() => setForm({ ...c })} onDelete={() => remove(c)} />
        ))}
      </div>

      {done.length > 0 && (
        <section className="challenge-card">
          <h2>
            <Trophy size={20} aria-hidden="true" /> Finished challenges
          </h2>
          <div className="t21-done-list">
            {done.map((c) => (
              <article key={c.id} className="t21-done" style={{ "--t21": c.color }}>
                <span className="t21-done-emoji">{c.emoji}</span>
                <div>
                  <strong>{c.name}</strong>
                  <small>
                    Finished {formatDisplayDate(c.completedAt)} · {c.restarts || 0} restart{c.restarts === 1 ? "" : "s"} ·{" "}
                    {(c.attempts || []).filter((a) => a.result === "completed").length}× completed
                  </small>
                </div>
                <button type="button" onClick={() => again(c)}>
                  <RotateCcw size={14} /> Do it again
                </button>
                <button type="button" aria-label={`Delete ${c.name}`} onClick={() => remove(c)}>
                  <Trash2 size={14} />
                </button>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function ChallengeCard({ challenge: c, today, onToggle, onEdit, onDelete }) {
  const notStarted = c.startDate > today;
  const status = runStatus(c, today);
  const ticked = c.checks?.[today] || [];
  const percent = Math.round((status.doneDays / CHALLENGE_DAYS) * 100);
  const bestDays = Math.max(bestRun(c), status.doneDays);
  const history = (c.attempts || []).filter((a) => a.result === "missed").slice(-3).reverse();

  return (
    <article className="challenge-card t21-card" style={{ "--t21": c.color || CHALLENGE_COLORS[0] }}>
      <header className="t21-card-head">
        <span className="t21-emoji">{c.emoji}</span>
        <div>
          <h3>{c.name}</h3>
          <p>
            {notStarted ? `Starts ${formatDisplayDate(c.startDate)}` : <>Day <b>{status.dayNumber}</b> of {CHALLENGE_DAYS}</>}
            {c.reminderTime && (
              <span className="t21-reminder">
                <Bell size={12} /> {c.reminderTime}
              </span>
            )}
          </p>
        </div>
        <div className="t21-streak" title="Days done in a row">
          <Flame size={16} /> {status.doneDays}
        </div>
      </header>

      <div className="t21-bar" role="progressbar" aria-valuemin={0} aria-valuemax={CHALLENGE_DAYS} aria-valuenow={status.doneDays} aria-label="Days done">
        <span style={{ width: `${percent}%` }} />
      </div>

      <div className="t21-days" aria-label="21-day calendar">
        {Array.from({ length: CHALLENGE_DAYS }, (_, i) => {
          const key = addDays(c.startDate, i);
          const state = key > today ? "future" : isDayDone(c, key) ? "done" : key === today ? "today" : "missed";
          const badge = BADGES.find((b) => b.day === i + 1);
          return (
            <span key={key} className={`t21-day is-${state}`} title={`${formatDisplayDate(key)}: ${state}`}>
              {state === "done" ? <Check size={13} /> : i + 1}
              {badge && <em>{badge.emoji}</em>}
            </span>
          );
        })}
      </div>

      {!notStarted && (
        <div className="t21-today">
          <p className="t21-today-title">{status.todayDone ? "✅ Today is done!" : "Today's tasks"}</p>
          {c.tasks.map((task) => (
            <label key={task.id} className={`t21-check ${ticked.includes(task.id) ? "is-on" : ""}`}>
              <input type="checkbox" checked={ticked.includes(task.id)} onChange={() => onToggle(c, task.id)} />
              <span>{task.label}</span>
            </label>
          ))}
        </div>
      )}

      <footer className="t21-foot">
        <div className="t21-badges" aria-label="Badges">
          {BADGES.map((b) => (
            <span key={b.day} className={status.doneDays >= b.day ? "is-on" : ""} title={`${b.name} badge`}>
              {b.emoji}
            </span>
          ))}
        </div>
        <small>
          Best: {bestDays} day{bestDays === 1 ? "" : "s"} · Restarts: {c.restarts || 0}
        </small>
        <div className="challenge-actions">
          <button type="button" onClick={onEdit}>Edit</button>
          <button type="button" onClick={onDelete} aria-label={`Delete ${c.name}`}>
            <Trash2 size={14} />
          </button>
        </div>
      </footer>

      {history.length > 0 && (
        <details className="t21-history">
          <summary>Past tries</summary>
          <ul>
            {history.map((a) => (
              <li key={`${a.start}-${a.end}`}>
                {formatDisplayDate(a.start)} → missed {formatDisplayDate(a.end)}: reached {a.days} day{a.days === 1 ? "" : "s"}
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}
