import { useEffect, useRef, useState } from "react";
import { SlidersHorizontal } from "lucide-react";

export const HOME_CARDS = [
  ["datetime", "Date and time"],
  ["countdowns", "Creative countdowns"],
  ["search", "Search box"],
  ["planner", "Daily planner"],
  ["calendar", "Calendar"],
  ["focus", "Focus mode"],
  ["suggestions", "Smart suggestions"],
  ["summary", "Summary cards"],
  ["water", "Water and goal"],
  ["assessments", "Upcoming assessments"],
  ["activity", "Activity summary"],
  ["weekly", "Weekly chart"],
];

const KEY = "taskbar-home-hidden";

export function useHiddenHomeCards() {
  const [hidden, setHidden] = useState(() => {
    try {
      const value = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(hidden));
  }, [hidden]);
  return [hidden, setHidden];
}

// "Customize" button: choose which cards show on Home (saved on this device).
export default function HomeCustomize({ hidden, onChange }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event.key === "Escape" || (event.type === "mousedown" && !box.current?.contains(event.target))) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const toggle = (key) => onChange(hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key]);

  return (
    <div className="home-customize" ref={box}>
      <button type="button" className="home-customize-button" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <SlidersHorizontal size={16} /> Customize
      </button>
      {open && (
        <div className="home-customize-menu" role="group" aria-label="Cards on Home">
          <p>Show on Home</p>
          {HOME_CARDS.map(([key, label]) => (
            <label key={key}>
              <input type="checkbox" checked={!hidden.includes(key)} onChange={() => toggle(key)} />
              {label}
            </label>
          ))}
          <button type="button" className="home-customize-reset" onClick={() => onChange([])}>
            Show all
          </button>
        </div>
      )}
    </div>
  );
}
