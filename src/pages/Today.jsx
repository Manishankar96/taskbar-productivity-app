import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Briefcase, CalendarClock, CheckCircle2, Circle, CreditCard, Flame, GraduationCap, Plus, Sun, Trash2, X } from "lucide-react";
import { saveItemToFirestore } from "../firebase/firestore";
import { getProfile } from "../utils/db";
import { getLocalDateKey, formatCurrency, formatDisplayDate } from "../utils/calculations";
import { cardLabel, cardUsage, daysUntil, nextDueDate, saveMoneyItem as saveItem, deleteMoneyItem as deleteItem, useMoneyCollection as useCollection } from "../services/moneyStore";
import { CHALLENGE_COLLECTION, runStatus } from "../services/challenge21";
import { confetti } from "../utils/confetti";
import { dueFollowUps } from "../components/career/JobBoard";
import { daysToBirthday } from "../services/healthReminders";
import { processRecurringTasks } from "../services/recurringTaskService";
import ProgressPanel from "../components/today/ProgressPanel";
import WeekPlanner from "../components/today/WeekPlanner";
import "../styles/Today.css";

// Short lines kept inside the app (no internet needed).
const QUOTES = [
  "Small steps every day beat big steps once a month.",
  "Do it now. Later becomes never.",
  "Discipline is choosing what you want most over what you want now.",
  "One page, one rep, one rupee saved. It adds up.",
  "You don't need more time. You need fewer distractions.",
  "Finish one thing before you start the next.",
  "Progress, not perfection.",
  "The best time to start was yesterday. The next best is today.",
  "Be stronger than your excuses.",
  "Your future self is watching. Make them proud.",
  "Hard work today, easy choices tomorrow.",
  "Focus on the next right step.",
  "Make it so easy you can't say no.",
  "A goal without a plan is just a wish.",
  "Win the morning, win the day.",
  "Show up even when you don't feel like it.",
  "Great things are built one ordinary day at a time.",
  "Less scrolling, more doing.",
  "Every expert was once a beginner.",
  "Don't count the days. Make the days count.",
  "Start where you are. Use what you have.",
  "Consistency is your superpower.",
  "Rest if you must, but don't quit.",
  "Done is better than perfect.",
  "With great power comes great responsibility — use your day well.",
  "Keep your promises to yourself.",
  "Tiny habits, big results.",
  "Learn something new today, even if it's small.",
  "Spend less than you earn. Save the rest first.",
  "The chain is strong when every day is a link.",
  "Today is a good day to have a good day.",
];

const COUNTDOWN_COLLECTION = "countdowns";

function greetingFor(hour) {
  if (hour < 5) return { text: "Good night", emoji: "🌙" };
  if (hour < 12) return { text: "Good morning", emoji: "☀️" };
  if (hour < 17) return { text: "Good afternoon", emoji: "🌤️" };
  return { text: "Good evening", emoji: "🌆" };
}

function doneOn(todo) {
  const at = todo.completedAt ? new Date(todo.completedAt) : null;
  return at && !Number.isNaN(at.getTime()) ? getLocalDateKey(at) : "";
}

function dayOfYear(date = new Date()) {
  return Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 86400000);
}

function daysLeftText(days) {
  if (days === 0) return "Today!";
  if (days === 1) return "Tomorrow";
  if (days < 0) return `${-days} day${days === -1 ? "" : "s"} ago`;
  return `in ${days} days`;
}

export default function Today() {
  const [todos] = useCollection("todoList");
  const [reminders] = useCollection("reminders");
  const [interviews] = useCollection("interviews");
  const [assessments] = useCollection("assessments");
  const [cards] = useCollection("creditCards");
  const [expenses] = useCollection("expenses");
  const [payments] = useCollection("cardPayments");
  const [challenges] = useCollection(CHALLENGE_COLLECTION);
  const [countdowns] = useCollection(COUNTDOWN_COLLECTION);
  const [applications] = useCollection("applications");
  const [birthdays] = useCollection("birthdays");
  const [sessions] = useCollection("studySessions");
  const [healthLogs] = useCollection("healthLog");

  const [name, setName] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [countdownForm, setCountdownForm] = useState(null);
  const [error, setError] = useState("");
  const celebrated = useRef(false);

  useEffect(() => {
    getProfile()
      .then((profile) => setName((Array.isArray(profile) ? profile[0] : profile)?.name || ""))
      .catch(() => {});
    processRecurringTasks().catch(() => {});
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const today = getLocalDateKey(now);
  const greeting = greetingFor(now.getHours());
  const quote = QUOTES[dayOfYear(now) % QUOTES.length];

  const todayTodos = useMemo(
    () =>
      todos
        .filter((t) => t.date && (t.date === today || (t.date < today && (t.completed !== true || doneOn(t) === today))))
        .sort((a, b) => Number(a.completed === true) - Number(b.completed === true) || (a.date || "").localeCompare(b.date || "")),
    [todos, today]
  );
  const openTodos = todayTodos.filter((t) => t.completed !== true);
  const doneToday = todayTodos.filter((t) => t.completed === true).length;

  const todayReminders = reminders
    .filter((r) => r.date === today && r.enabled !== false)
    .sort((a, b) => (a.time || "").localeCompare(b.time || ""));

  const todayInterviews = interviews.filter((i) => i.date === today && !["Completed", "Cancelled", "Rejected", "Selected"].includes(i.status));
  const soonTests = assessments
    .filter((a) => a.date && a.date >= today && a.status !== "completed")
    .filter((a) => daysUntil(new Date(`${a.date}T12:00`)) <= 3)
    .sort((a, b) => a.date.localeCompare(b.date));

  const cardBills = cards
    .map((card) => {
      const due = nextDueDate(card, now);
      return { card, due, days: daysUntil(due, now), used: cardUsage(card, expenses, payments).used };
    })
    .filter((b) => b.days <= 3 && b.used > 0);

  const challengeTodo = challenges
    .filter((c) => c.status === "active" && c.startDate <= today)
    .map((c) => ({ c, status: runStatus(c, today) }))
    .filter(({ status }) => !status.todayDone);

  const followUps = dueFollowUps(applications, today);
  const soonBirthdays = birthdays
    .map((b) => ({ ...b, days: daysToBirthday(b.monthDay, now) }))
    .filter((b) => b.days <= 7)
    .sort((a, b) => a.days - b.days);

  const sortedCountdowns = [...countdowns].sort((a, b) => (a.date || "").localeCompare(b.date || ""));

  const total = openTodos.length + followUps.length + todayReminders.length + todayInterviews.length + soonTests.length + cardBills.length + challengeTodo.length;

  async function toggleTodo(todo) {
    const completed = todo.completed !== true;
    const updated = { ...todo, id: String(todo.id), completed, completedAt: completed ? new Date().toISOString() : null };
    if (completed) updated.historyCategory = "Tasks";
    else delete updated.historyCategory;
    try {
      await saveItemToFirestore("todoList", String(todo.id), updated);
      if (completed && openTodos.length === 1 && !celebrated.current) {
        celebrated.current = true;
        confetti(140);
      }
      if (!completed) celebrated.current = false;
    } catch (err) {
      setError(err.message || "Could not save.");
    }
  }

  async function saveCountdown(event) {
    event.preventDefault();
    if (!countdownForm.title.trim() || !countdownForm.date) return setError("Add a name and a date.");
    await saveItem(COUNTDOWN_COLLECTION, { ...countdownForm, title: countdownForm.title.trim() });
    setCountdownForm(null);
    setError("");
  }

  const summary =
    total === 0
      ? "Nothing pending today. Enjoy your day! 🎉"
      : `You have ${total} thing${total === 1 ? "" : "s"} to do today.`;

  return (
    <div className="today-page">
      <header className="today-hero">
        <div>
          <p className="today-eyebrow">
            {greeting.emoji} {greeting.text}
            {name ? `, ${name}` : ""}
          </p>
          <h1 className="page-title">Today</h1>
          <p className="today-date">{now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</p>
          <p className="today-summary">{summary}</p>
        </div>
        <blockquote className="today-quote">
          <Sun size={18} aria-hidden="true" />
          <span>{quote}</span>
        </blockquote>
      </header>

      {error && <p className="today-error" role="alert">{error}</p>}

      <section className="today-countdowns" aria-label="Countdowns">
        {sortedCountdowns.map((c) => {
          const days = daysUntil(new Date(`${c.date}T12:00`), now);
          return (
            <article key={c.id} className={`today-countdown ${days <= 3 && days >= 0 ? "is-close" : ""}`}>
              <span className="today-countdown-emoji">{c.emoji || "⏳"}</span>
              <div>
                <strong>{c.title}</strong>
                <small>{formatDisplayDate(c.date)}</small>
              </div>
              <b>{days > 1 ? <>{days}<small> days</small></> : daysLeftText(days)}</b>
              <button type="button" className="today-icon-button" aria-label={`Delete ${c.title}`} onClick={() => deleteItem(COUNTDOWN_COLLECTION, c.id)}>
                <Trash2 size={14} />
              </button>
            </article>
          );
        })}
        {countdownForm ? (
          <form className="today-countdown today-countdown-form" onSubmit={saveCountdown}>
            <select value={countdownForm.emoji} aria-label="Emoji" onChange={(e) => setCountdownForm({ ...countdownForm, emoji: e.target.value })}>
              {["⏳", "📝", "🎂", "✈️", "💼", "🎉", "🏏", "🎬"].map((e) => (
                <option key={e}>{e}</option>
              ))}
            </select>
            <input autoFocus placeholder="Exam, trip, birthday…" aria-label="Countdown name" value={countdownForm.title} maxLength={40} onChange={(e) => setCountdownForm({ ...countdownForm, title: e.target.value })} />
            <input type="date" aria-label="Countdown date" min={today} value={countdownForm.date} onChange={(e) => setCountdownForm({ ...countdownForm, date: e.target.value })} />
            <button type="submit" className="today-add">Save</button>
            <button type="button" className="today-icon-button" aria-label="Cancel" onClick={() => setCountdownForm(null)}>
              <X size={14} />
            </button>
          </form>
        ) : (
          <button type="button" className="today-countdown today-countdown-new" onClick={() => setCountdownForm({ title: "", date: "", emoji: "⏳" })}>
            <Plus size={16} /> Add countdown
          </button>
        )}
      </section>

      <div className="today-grid">
        <section className="today-card today-tasks">
          <div className="today-card-head">
            <h2>
              <CheckCircle2 size={18} /> Tasks
            </h2>
            <span>
              {doneToday}/{todayTodos.length} done
            </span>
          </div>
          {todayTodos.length > 0 && (
            <div className="today-progress" aria-hidden="true">
              <span style={{ width: `${Math.round((doneToday / todayTodos.length) * 100)}%` }} />
            </div>
          )}
          {todayTodos.length === 0 ? (
            <p className="today-empty">
              No tasks for today. <Link to="/todo-list">Add one</Link>
            </p>
          ) : (
            <ul className="today-list">
              {todayTodos.map((todo) => (
                <li key={todo.id} className={todo.completed ? "is-done" : ""}>
                  <button type="button" className="today-check" aria-pressed={todo.completed === true} aria-label={`Mark "${todo.title}" ${todo.completed ? "not done" : "done"}`} onClick={() => toggleTodo(todo)}>
                    {todo.completed ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                  </button>
                  <span>{todo.title}</span>
                  {todo.date < today && <em className="today-tag is-late">Late</em>}
                </li>
              ))}
            </ul>
          )}
          {todayTodos.length > 0 && openTodos.length === 0 && <p className="today-win">🎉 All tasks done. Great work!</p>}
        </section>

        <section className="today-card">
          <div className="today-card-head">
            <h2>
              <CalendarClock size={18} /> Coming up
            </h2>
          </div>
          {soonBirthdays.length + followUps.length + todayReminders.length + todayInterviews.length + soonTests.length + cardBills.length + challengeTodo.length === 0 ? (
            <p className="today-empty">Nothing else today.</p>
          ) : (
            <ul className="today-list today-links">
              {todayReminders.map((r) => (
                <li key={`r-${r.id}`}>
                  <Bell size={16} />
                  <Link to="/reminders">{r.title}</Link>
                  {r.time && <em className="today-tag">{r.time}</em>}
                </li>
              ))}
              {soonBirthdays.map((b) => (
                <li key={`b-${b.id}`}>
                  <b className="today-emoji" aria-hidden="true">🎂</b>
                  <Link to="/health">{b.name}'s birthday</Link>
                  <em className={`today-tag ${b.days === 0 ? "is-late" : ""}`}>{daysLeftText(b.days)}</em>
                </li>
              ))}
              {followUps.map((a) => (
                <li key={`f-${a.id}`}>
                  <Briefcase size={16} />
                  <Link to="/applications">Follow up: {a.company}{a.role ? ` (${a.role})` : ""}</Link>
                  <em className="today-tag">Job</em>
                </li>
              ))}
              {todayInterviews.map((i) => (
                <li key={`i-${i.id}`}>
                  <Briefcase size={16} />
                  <Link to="/interviews">Interview: {i.company}{i.role ? ` (${i.role})` : ""}</Link>
                  {i.time && <em className="today-tag">{i.time}</em>}
                </li>
              ))}
              {soonTests.map((a) => (
                <li key={`a-${a.id}`}>
                  <GraduationCap size={16} />
                  <Link to="/assessments">{a.title}</Link>
                  <em className="today-tag">{daysLeftText(daysUntil(new Date(`${a.date}T12:00`), now))}</em>
                </li>
              ))}
              {cardBills.map((b) => (
                <li key={`c-${b.card.id}`}>
                  <CreditCard size={16} />
                  <Link to="/cards">
                    Pay {cardLabel(b.card)}: {formatCurrency(b.used)}
                  </Link>
                  <em className="today-tag is-late">{daysLeftText(b.days)}</em>
                </li>
              ))}
              {challengeTodo.map(({ c, status }) => (
                <li key={`t-${c.id}`}>
                  <Flame size={16} />
                  <Link to="/challenges">
                    {c.emoji} {c.name}: Day {status.dayNumber} of 21
                  </Link>
                  <em className="today-tag">Not done</em>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="today-grid">
        <WeekPlanner todos={todos} today={today} />
        <ProgressPanel todos={todos} sessions={sessions} challenges={challenges} healthLogs={healthLogs} applications={applications} today={today} />
      </div>
    </div>
  );
}
