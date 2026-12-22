import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { CornerDownLeft, FileText, Plus, Search } from "lucide-react";
import { getItemsFromFirestore, saveItemToFirestore } from "../../firebase/firestore";
import { searchAll } from "../../services/searchService";
import { getTodayLocalDateKey } from "../../utils/calculations";

// Which saved data to search, and the page that shows it.
const SOURCES = [
  ["todoList", "Tasks", "/todo-list"],
  ["reminders", "Reminders", "/reminders"],
  ["quickNotes", "Notes", "/quick-notes"],
  ["topics", "Learning", "/learning"],
  ["goals", "Goals", "/goals"],
  ["assessments", "Assessments", "/assessments"],
  ["applications", "Applications", "/applications"],
  ["savedJobs", "Saved Jobs", "/saved-jobs"],
  ["interviews", "Interviews", "/interviews"],
  ["projects", "Projects", "/projects"],
  ["expenses", "Expenses", "/expenses"],
  ["income", "Income", "/income"],
  ["creativeVideos", "YouTube", "/youtube-studio"],
  ["creativeStories", "Stories", "/story-studio"],
  ["challenges21", "21-Day", "/challenges"],
  ["savingsGoals", "Savings", "/savings"],
];

export const OPEN_SEARCH_EVENT = "taskbar-open-search";

export default function CommandPalette({ pages = [] }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [data, setData] = useState([]);
  const [active, setActive] = useState(0);
  const [message, setMessage] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
    };
  }, []);

  // Load fresh data each time it opens.
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    setMessage("");
    setTimeout(() => inputRef.current?.focus(), 0);
    let cancelled = false;
    Promise.all(
      SOURCES.map(([name, label, path]) =>
        getItemsFromFirestore(name)
          .then((items) => ({ name: label, items: items.map((item) => ({ ...item, __path: path })) }))
          .catch(() => ({ name: label, items: [] }))
      )
    ).then((list) => !cancelled && setData(list));
    return () => {
      cancelled = true;
    };
  }, [open]);

  const results = useMemo(() => {
    const text = query.trim().toLowerCase();
    const pageHits = pages
      .filter((page) => !text || page.label.toLowerCase().includes(text))
      .slice(0, text ? 5 : 8)
      .map((page) => ({ key: `page-${page.path}`, kind: "page", title: page.label, hint: "Go to page", run: () => navigate(page.path) }));
    if (!text) return pageHits;

    const itemHits = searchAll(text, data, 12).map((hit) => ({
      key: `${hit.source}-${hit.id}`,
      kind: "item",
      title: hit.title,
      hint: hit.source,
      run: () => navigate(hit.item.__path),
    }));

    const add = {
      key: "add-task",
      kind: "add",
      title: `Add task for today: “${query.trim()}”`,
      hint: "Enter",
      run: async () => {
        const id = String(Date.now());
        await saveItemToFirestore("todoList", id, { id, title: query.trim(), date: getTodayLocalDateKey(), completed: false, createdAt: new Date().toISOString() });
        return "Task added for today ✓";
      },
    };
    return [...pageHits, ...itemHits, add];
  }, [query, data, pages, navigate]);

  async function choose(result) {
    if (!result) return;
    try {
      const done = await result.run();
      if (typeof done === "string") {
        setMessage(done);
        setQuery("");
        return;
      }
      setOpen(false);
    } catch (error) {
      setMessage(error.message || "Could not do that.");
    }
  }

  function onKeyDown(event) {
    if (event.key === "Escape") setOpen(false);
    else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => Math.min(results.length - 1, i + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(results[active]);
    }
  }

  if (!open) return null;

  return createPortal(
    <div className="cmdk-overlay" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div className="cmdk" role="dialog" aria-modal="true" aria-label="Search">
        <div className="cmdk-input">
          <Search size={18} aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            placeholder="Search pages, tasks, jobs, notes… or type a new task"
            aria-label="Search"
            aria-controls="cmdk-results"
            aria-activedescendant={results[active] ? `cmdk-${results[active].key}` : undefined}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
              setMessage("");
            }}
            onKeyDown={onKeyDown}
          />
          <kbd>Esc</kbd>
        </div>
        {message && <p className="cmdk-message" role="status">{message}</p>}
        <ul id="cmdk-results" className="cmdk-results" role="listbox">
          {results.map((result, index) => (
            <li
              key={result.key}
              id={`cmdk-${result.key}`}
              role="option"
              aria-selected={index === active}
              className={index === active ? "is-active" : ""}
              onMouseEnter={() => setActive(index)}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(result);
              }}
            >
              {result.kind === "add" ? <Plus size={16} /> : result.kind === "page" ? <CornerDownLeft size={16} /> : <FileText size={16} />}
              <span>{result.title}</span>
              <small>{result.hint}</small>
            </li>
          ))}
        </ul>
        <p className="cmdk-foot">↑ ↓ to move · Enter to open · Ctrl + K to open anytime</p>
      </div>
    </div>,
    document.body
  );
}
