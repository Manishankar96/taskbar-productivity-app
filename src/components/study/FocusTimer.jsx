import { useEffect, useRef, useState } from "react";
import { Pause, Play, Square, Timer } from "lucide-react";
import { getLocalDateKey } from "../../utils/calculations";
import { confetti } from "../../utils/confetti";

const KEY = "taskbar-focus-timer";
const PRESETS = [25, 45, 60];

const pad = (n) => String(n).padStart(2, "0");
const clock = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || null;
  } catch {
    return null;
  }
}

// Focus timer. When it ends (or you stop after 1+ minute) it saves a study session.
export default function FocusTimer({ onSave }) {
  const [state, setState] = useState(() => load() || { subject: "", topic: "", minutes: 25, status: "idle" });
  const [now, setNow] = useState(Date.now());
  const [message, setMessage] = useState("");
  const finishing = useRef(false);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    if (state.status !== "running") return undefined;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [state.status]);

  const totalMs = state.minutes * 60000;
  const usedMs =
    state.status === "running" ? (state.usedMs || 0) + (now - state.resumedAt) : state.usedMs || 0;
  const leftMs = Math.max(0, totalMs - usedMs);
  const percent = Math.min(100, (usedMs / totalMs) * 100);

  async function finish(studiedMs) {
    if (finishing.current) return;
    finishing.current = true;
    const minutes = Math.round(studiedMs / 60000);
    const reset = { ...state, status: "idle", usedMs: 0, resumedAt: null, startedAt: null };
    if (minutes < 1) {
      setState(reset);
      setMessage("Stopped. Less than a minute, so nothing was saved.");
      finishing.current = false;
      return;
    }
    const start = new Date(state.startedAt || Date.now() - studiedMs);
    const end = new Date(start.getTime() + minutes * 60000);
    try {
      await onSave({
        subject: state.subject.trim() || "Focus",
        topic: state.topic.trim(),
        date: getLocalDateKey(start),
        startTime: clock(start),
        endTime: clock(end),
        duration: minutes,
        notes: "Saved by focus timer",
      });
      setState(reset);
      setMessage(`Saved ${minutes} minute${minutes === 1 ? "" : "s"} of ${state.subject.trim() || "focus"} ✓`);
      if (minutes >= state.minutes) {
        confetti(90);
        navigator.vibrate?.([200, 100, 200]);
      }
    } catch (error) {
      setMessage(error.message || "Could not save the session.");
    } finally {
      finishing.current = false;
    }
  }

  useEffect(() => {
    if (state.status === "running" && leftMs === 0) finish(totalMs);
    // finish only when time runs out
  }, [leftMs, state.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => {
    setMessage("");
    setState((s) => ({ ...s, status: "running", resumedAt: Date.now(), usedMs: 0, startedAt: Date.now() }));
    setNow(Date.now());
  };
  const pause = () => setState((s) => ({ ...s, status: "paused", usedMs: (s.usedMs || 0) + (Date.now() - s.resumedAt), resumedAt: null }));
  const resume = () => {
    setState((s) => ({ ...s, status: "running", resumedAt: Date.now() }));
    setNow(Date.now());
  };

  const busy = state.status !== "idle";
  const mm = Math.floor(leftMs / 60000);
  const ss = Math.floor((leftMs % 60000) / 1000);

  return (
    <section className="focus-timer" aria-label="Focus timer">
      <div className="focus-ring" style={{ "--p": `${percent}%` }}>
        <div>
          <strong aria-live="off">
            {pad(mm)}:{pad(ss)}
          </strong>
          <small>{state.status === "running" ? "Focus…" : state.status === "paused" ? "Paused" : `${state.minutes} min`}</small>
        </div>
      </div>

      <div className="focus-body">
        <h2>
          <Timer size={18} /> Focus timer
        </h2>
        <div className="focus-fields">
          <input placeholder="Subject (e.g. Java)" aria-label="Subject" maxLength={60} value={state.subject} disabled={busy} onChange={(e) => setState({ ...state, subject: e.target.value })} />
          <input placeholder="Topic (optional)" aria-label="Topic" maxLength={80} value={state.topic} disabled={busy} onChange={(e) => setState({ ...state, topic: e.target.value })} />
        </div>
        <div className="focus-presets" role="radiogroup" aria-label="Minutes">
          {PRESETS.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={state.minutes === m} disabled={busy} className={state.minutes === m ? "is-on" : ""} onClick={() => setState({ ...state, minutes: m })}>
              {m} min
            </button>
          ))}
        </div>
        <div className="focus-actions">
          {state.status === "idle" && (
            <button type="button" className="focus-start" onClick={start}>
              <Play size={16} /> Start
            </button>
          )}
          {state.status === "running" && (
            <button type="button" onClick={pause}>
              <Pause size={16} /> Pause
            </button>
          )}
          {state.status === "paused" && (
            <button type="button" className="focus-start" onClick={resume}>
              <Play size={16} /> Resume
            </button>
          )}
          {busy && (
            <button type="button" onClick={() => finish(usedMs)}>
              <Square size={14} /> Stop & save
            </button>
          )}
        </div>
        {message && <p className="focus-message" role="status">{message}</p>}
      </div>
    </section>
  );
}
