import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Cake, Moon, Pill, Plus, Scale, Smile, Trash2 } from "lucide-react";
import GlassModal from "../../components/common/GlassModal";
import { deleteMoneyItem as deleteItem, saveMoneyItem as saveItem, useMoneyCollection as useCollection } from "../../services/moneyStore";
import { daysToBirthday, enableHealthReminders, syncHealthReminders } from "../../services/healthReminders";
import { getLocalDateKey } from "../../utils/calculations";
import "../../styles/Health.css";

const LOG = "healthLog";
const MEDS = "medicines";
const BDAYS = "birthdays";

const MOODS = [
  { value: 1, emoji: "😞", label: "Bad" },
  { value: 2, emoji: "😕", label: "Low" },
  { value: 3, emoji: "😐", label: "Okay" },
  { value: 4, emoji: "🙂", label: "Good" },
  { value: 5, emoji: "😄", label: "Great" },
];

const tooltipStyle = { background: "#0d0f18", border: "1px solid rgba(255,255,255,0.14)", borderRadius: 12, color: "#fff" };

function lastDays(count, today) {
  const [y, m, d] = today.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => getLocalDateKey(new Date(y, m - 1, d - (count - 1 - i), 12)));
}

export default function Health() {
  const [logs] = useCollection(LOG);
  const [medicines] = useCollection(MEDS);
  const [birthdays] = useCollection(BDAYS);
  const [medForm, setMedForm] = useState(null);
  const [bdayForm, setBdayForm] = useState(null);
  const [error, setError] = useState("");

  const today = getLocalDateKey();
  const todayLog = logs.find((l) => l.id === today) || { id: today, date: today };
  const [draft, setDraft] = useState({ sleep: "", weight: "" });

  useEffect(() => {
    setDraft({ sleep: todayLog.sleep ?? "", weight: todayLog.weight ?? "" });
    // Refill the boxes when today's saved values arrive.
  }, [todayLog.sleep, todayLog.weight]);

  useEffect(() => {
    syncHealthReminders(medicines, birthdays);
  }, [medicines, birthdays]);

  const saveLog = (patch) => saveItem(LOG, { ...todayLog, date: today, ...patch }).catch((e) => setError(e.message));

  function saveNumber(field, value, min, max) {
    if (value === "") return saveLog({ [field]: null });
    const number = Number(value);
    if (!Number.isFinite(number) || number < min || number > max) return setError(`Enter ${field} between ${min} and ${max}.`);
    setError("");
    return saveLog({ [field]: number });
  }

  const days = useMemo(() => lastDays(14, today), [today]);
  const chart = useMemo(
    () =>
      days.map((key) => {
        const log = logs.find((l) => l.id === key) || {};
        return { day: key.slice(8), sleep: log.sleep ?? null, weight: log.weight ?? null, mood: log.mood ?? null };
      }),
    [logs, days]
  );

  const sleepDays = chart.filter((c) => c.sleep);
  const avgSleep = sleepDays.length ? (sleepDays.reduce((s, c) => s + c.sleep, 0) / sleepDays.length).toFixed(1) : "–";
  const weights = chart.filter((c) => c.weight);
  const weightChange = weights.length > 1 ? (weights[weights.length - 1].weight - weights[0].weight).toFixed(1) : null;

  const taken = todayLog.meds || [];
  const toggleMed = (key) => saveLog({ meds: taken.includes(key) ? taken.filter((k) => k !== key) : [...taken, key] });

  const upcomingBirthdays = [...birthdays].map((b) => ({ ...b, days: daysToBirthday(b.monthDay) })).sort((a, b) => a.days - b.days);

  async function submitMed(event) {
    event.preventDefault();
    const times = medForm.times.split(",").map((t) => t.trim()).filter((t) => /^\d{2}:\d{2}$/.test(t));
    if (!medForm.name.trim() || !times.length) return setError("Add a name and at least one time like 08:00.");
    await saveItem(MEDS, { ...medForm, name: medForm.name.trim(), dose: medForm.dose.trim(), times, active: true });
    enableHealthReminders();
    setMedForm(null);
    setError("");
  }

  async function submitBirthday(event) {
    event.preventDefault();
    if (!bdayForm.name.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(bdayForm.date)) return setError("Add a name and a date.");
    await saveItem(BDAYS, { id: bdayForm.id, name: bdayForm.name.trim(), monthDay: bdayForm.date.slice(5), year: bdayForm.date.slice(0, 4) });
    enableHealthReminders();
    setBdayForm(null);
    setError("");
  }

  return (
    <div className="health-page">
      <header className="health-header">
        <h1 className="page-title">Health</h1>
        <p>Log mood, sleep and weight each day. Get medicine and birthday reminders.</p>
      </header>

      {error && !medForm && !bdayForm && <p className="money-error" role="alert">{error}</p>}

      <section className="health-card health-today">
        <h2>Today</h2>
        <div className="health-mood" role="radiogroup" aria-label="Mood today">
          <span className="health-label">
            <Smile size={16} /> Mood
          </span>
          {MOODS.map((m) => (
            <button key={m.value} type="button" role="radio" aria-checked={todayLog.mood === m.value} aria-label={m.label} title={m.label} className={todayLog.mood === m.value ? "is-on" : ""} onClick={() => saveLog({ mood: todayLog.mood === m.value ? null : m.value })}>
              {m.emoji}
            </button>
          ))}
        </div>
        <div className="health-inputs">
          <label>
            <span className="health-label">
              <Moon size={16} /> Sleep (hours)
            </span>
            <input type="number" min="0" max="24" step="0.5" inputMode="decimal" placeholder="7.5" value={draft.sleep} onChange={(e) => setDraft({ ...draft, sleep: e.target.value })} onBlur={() => saveNumber("sleep", draft.sleep, 0, 24)} />
          </label>
          <label>
            <span className="health-label">
              <Scale size={16} /> Weight (kg)
            </span>
            <input type="number" min="20" max="300" step="0.1" inputMode="decimal" placeholder="68.5" value={draft.weight} onChange={(e) => setDraft({ ...draft, weight: e.target.value })} onBlur={() => saveNumber("weight", draft.weight, 20, 300)} />
          </label>
        </div>
      </section>

      <div className="health-grid">
        <section className="health-card">
          <div className="health-card-head">
            <h2>Sleep – last 14 days</h2>
            <span>Avg {avgSleep} h</span>
          </div>
          <div className="health-chart">
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={chart}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="day" stroke="#6f7689" fontSize={11} tickLine={false} />
                <YAxis stroke="#6f7689" fontSize={11} width={28} domain={[0, 12]} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v} h`, "Sleep"]} />
                <Bar dataKey="sleep" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="health-card">
          <div className="health-card-head">
            <h2>Weight – last 14 days</h2>
            <span>{weightChange === null ? "Add 2+ days" : `${weightChange > 0 ? "+" : ""}${weightChange} kg`}</span>
          </div>
          <div className="health-chart">
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={chart}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="day" stroke="#6f7689" fontSize={11} tickLine={false} />
                <YAxis stroke="#6f7689" fontSize={11} width={34} domain={["dataMin - 2", "dataMax + 2"]} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v} kg`, "Weight"]} />
                <Line dataKey="weight" stroke="#e2231a" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="health-card">
        <div className="health-card-head">
          <h2>Mood – last 14 days</h2>
        </div>
        <div className="health-mood-row">
          {chart.map((c) => (
            <span key={c.day} title={`Day ${c.day}`}>
              <b>{c.mood ? MOODS[c.mood - 1].emoji : "·"}</b>
              <small>{c.day}</small>
            </span>
          ))}
        </div>
      </section>

      <div className="health-grid">
        <section className="health-card">
          <div className="health-card-head">
            <h2>
              <Pill size={18} /> Medicines
            </h2>
            <button type="button" className="health-add" onClick={() => setMedForm({ name: "", dose: "", times: "08:00" })}>
              <Plus size={14} /> Add
            </button>
          </div>
          {medicines.length === 0 ? (
            <p className="health-empty">No medicines. Add one to get daily reminders.</p>
          ) : (
            <ul className="health-list">
              {medicines.flatMap((m) =>
                (m.times || []).map((time) => {
                  const key = `${m.id}@${time}`;
                  return (
                    <li key={key} className={taken.includes(key) ? "is-done" : ""}>
                      <label>
                        <input type="checkbox" checked={taken.includes(key)} onChange={() => toggleMed(key)} />
                        <span>
                          {m.name}
                          {m.dose ? ` · ${m.dose}` : ""}
                        </span>
                      </label>
                      <em>{time}</em>
                      <button type="button" className="health-icon" aria-label={`Delete ${m.name}`} onClick={() => window.confirm(`Delete ${m.name}?`) && deleteItem(MEDS, m.id)}>
                        <Trash2 size={14} />
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          )}
        </section>

        <section className="health-card">
          <div className="health-card-head">
            <h2>
              <Cake size={18} /> Birthdays
            </h2>
            <button type="button" className="health-add" onClick={() => setBdayForm({ name: "", date: "" })}>
              <Plus size={14} /> Add
            </button>
          </div>
          {upcomingBirthdays.length === 0 ? (
            <p className="health-empty">No birthdays saved. You'll get a reminder at 9 AM on the day.</p>
          ) : (
            <ul className="health-list">
              {upcomingBirthdays.map((b) => (
                <li key={b.id} className={b.days === 0 ? "is-today" : ""}>
                  <span>🎂 {b.name}</span>
                  <em>{b.days === 0 ? "Today!" : b.days === 1 ? "Tomorrow" : `in ${b.days} days`}</em>
                  <button type="button" className="health-icon" aria-label={`Delete ${b.name}`} onClick={() => window.confirm(`Delete ${b.name}?`) && deleteItem(BDAYS, b.id)}>
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {medForm && (
        <GlassModal small title="Add medicine" onClose={() => { setMedForm(null); setError(""); }} onSubmit={submitMed} error={error}>
          <div className="money-field">
            <label htmlFor="med-name">Name</label>
            <input id="med-name" autoFocus maxLength={60} placeholder="Vitamin D" value={medForm.name} onChange={(e) => setMedForm({ ...medForm, name: e.target.value })} />
          </div>
          <div className="money-field">
            <label htmlFor="med-dose">Dose (optional)</label>
            <input id="med-dose" maxLength={40} placeholder="1 tablet" value={medForm.dose} onChange={(e) => setMedForm({ ...medForm, dose: e.target.value })} />
          </div>
          <div className="money-field">
            <label htmlFor="med-times">Times (comma between)</label>
            <input id="med-times" placeholder="08:00, 20:00" value={medForm.times} onChange={(e) => setMedForm({ ...medForm, times: e.target.value })} />
          </div>
        </GlassModal>
      )}

      {bdayForm && (
        <GlassModal small title="Add birthday" onClose={() => { setBdayForm(null); setError(""); }} onSubmit={submitBirthday} error={error}>
          <div className="money-field">
            <label htmlFor="bday-name">Name</label>
            <input id="bday-name" autoFocus maxLength={60} placeholder="Amma" value={bdayForm.name} onChange={(e) => setBdayForm({ ...bdayForm, name: e.target.value })} />
          </div>
          <div className="money-field">
            <label htmlFor="bday-date">Birthday</label>
            <input id="bday-date" type="date" value={bdayForm.date} onChange={(e) => setBdayForm({ ...bdayForm, date: e.target.value })} />
          </div>
        </GlassModal>
      )}
    </div>
  );
}
