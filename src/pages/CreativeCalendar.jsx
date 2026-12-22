import {
  useMemo,
  useState,
} from "react";

import { Link } from "react-router-dom";

import useCreativeData from "../hooks/useCreativeData";

import {
  dateKey,
  parseDay,
  displayDate,
  safeLink,
} from "../services/creativeModel";

import {
  saveManualEvent,
  deleteManualEvent,
} from "../services/creativeStore";

import CreativeDialog from "../components/creative/CreativeDialog";

import "../styles/CreativeStudio.css";

// Move a date forward or backward.
function shiftDate(date, amount) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

// Get Monday of the selected week.
function getMonday(date) {
  return shiftDate(
    date,
    -((date.getDay() + 6) % 7)
  );
}

function blankEvent(date) {
  return {
    title: "",
    type: "personal",
    channelId: "",
    activity: "Personal task",
    date,
    time: "",
    status: "Planned",
    notes: "",
    link: "",
  };
}

export default function CreativeCalendar() {
  const data = useCreativeData();

  const [selected, setSelected] = useState(
    () => dateKey()
  );

  const [view, setView] = useState("month");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");

  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedDate =
    parseDay(selected) || new Date();

  // Filter calendar activities.
  const events = useMemo(() => {
    return data.events.filter((item) => {
      let matchesFilter = false;

      if (filter === "all") {
        matchesFilter = true;
      } else if (
        filter === "story" ||
        filter === "personal"
      ) {
        matchesFilter = item.type === filter;
      } else {
        matchesFilter =
          item.type === "youtube" &&
          item.channelId === filter;
      }

      const searchText = query.toLowerCase();

      const matchesSearch = [
        item.title,
        item.activity,
        item.channelName,
        item.editor,
        item.notes,
        item.status,
      ].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(searchText)
      );

      return matchesFilter && matchesSearch;
    });
  }, [data.events, filter, query]);

  // Group activities by date.
  const eventsByDay = useMemo(() => {
    const map = new Map();

    for (const event of events) {
      if (!map.has(event.date)) {
        map.set(event.date, []);
      }

      map.get(event.date).push(event);
    }

    return map;
  }, [events]);

  // Build the visible month, week, or day.
  const days = useMemo(() => {
    const chosen = parseDay(selected);

    if (view === "day") {
      return [chosen];
    }

    const start =
      view === "week"
        ? getMonday(chosen)
        : getMonday(
            new Date(
              chosen.getFullYear(),
              chosen.getMonth(),
              1,
              12
            )
          );

    const end =
      view === "week"
        ? shiftDate(start, 6)
        : shiftDate(
            getMonday(
              new Date(
                chosen.getFullYear(),
                chosen.getMonth() + 1,
                0,
                12
              )
            ),
            6
          );

    const result = [];

    for (
      let day = start;
      day <= end;
      day = shiftDate(day, 1)
    ) {
      result.push(day);
    }

    return result;
  }, [selected, view]);

  const selectedEvents =
    eventsByDay.get(selected) || [];

  const filters = [
    ["all", "All Activities"],
    ...data.channels.map((channel) => [
      channel.id,
      channel.name,
    ]),
    ["story", "Stories"],
    ["personal", "Personal Tasks"],
  ];

  const hasUnassignedYouTubeEvents =
    data.legacy.some(
      (item) =>
        item.type === "youtube" &&
        !item.channelId
    );

  let periodTitle = "";

  if (view === "month") {
    periodTitle = selectedDate.toLocaleDateString(
      "en-IN",
      {
        month: "long",
        year: "numeric",
      }
    );
  } else if (view === "day") {
    periodTitle = displayDate(selected);
  } else {
    periodTitle =
      `${displayDate(dateKey(days[0]))} – ` +
      displayDate(
        dateKey(days[days.length - 1])
      );
  }

  function navigate(direction) {
    const next =
      view === "month"
        ? new Date(
            selectedDate.getFullYear(),
            selectedDate.getMonth() + direction,
            1,
            12
          )
        : shiftDate(
            selectedDate,
            direction * (view === "week" ? 7 : 1)
          );

    setSelected(dateKey(next));
  }

  function updateField(name, value) {
    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function openPersonalEvent() {
    setError("");
    setForm(blankEvent(selected));
  }

  function editManualEvent(item) {
    const original = data.legacy.find(
      (value) => value.id === item.sourceId
    );

    if (!original) {
      return;
    }

    setError("");

    setForm({
      ...blankEvent(selected),
      ...original,
    });
  }

  async function handleSave(event) {
    event.preventDefault();

    if (
      !form.title.trim() ||
      !parseDay(form.date)
    ) {
      setError("Enter a title and valid date.");
      return;
    }

    if (form.link && !safeLink(form.link)) {
      setError("Use an http:// or https:// link.");
      return;
    }

    if (busy) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      await saveManualEvent({
        ...form,
        title: form.title.trim(),
        link: form.link.trim(),
      });

      setSelected(form.date);
      setForm(null);
      setNotice("Event saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(item) {
    const confirmed = window.confirm(
      `Delete “${item.title}”?`
    );

    if (!confirmed) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      await deleteManualEvent(item.sourceId);
      setNotice("Event deleted.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function getEventLabel(item) {
    if (item.channelName) {
      return item.channelName;
    }

    if (item.type === "story") {
      return "Story";
    }

    if (item.type === "youtube") {
      return "YouTube";
    }

    return "Personal";
  }

  function getSourceLabel(item) {
    if (item.type === "youtube") {
      return "video";
    }

    if (item.type === "story") {
      return "story";
    }

    return "task";
  }

  return (
    <main className="cs-scope cs-page">
      <header className="cs-header">
        <div>
          <p className="cs-eyebrow">
            EVERY IDEA. ONE CALENDAR.
          </p>

          <h1>Creative Calendar</h1>

          <p>
            Your channels, stories, and personal
            plans in one place.
          </p>
        </div>

        <button
          type="button"
          className="cs-primary"
          disabled={
            busy || data.loading || !data.user
          }
          onClick={openPersonalEvent}
        >
          + Personal event
        </button>
      </header>

      <nav
        className="cs-links"
        aria-label="Creative pages"
      >
        <Link to="/youtube-studio">
          YouTube Studio ↗
        </Link>

        <Link to="/story-studio">
          Story Studio ↗
        </Link>

        <Link to="/todo-list">
          Personal tasks ↗
        </Link>
      </nav>

      <p className="cs-help">
        Studio activities update automatically.
        Open an activity to edit its video or story.
        Earlier activity dates remain visible.
      </p>

      {data.error && (
        <p className="cs-error" role="alert">
          {data.error}
        </p>
      )}

      {error && !form && (
        <p className="cs-error" role="alert">
          {error}
        </p>
      )}

      {notice && (
        <p className="cs-notice" role="status">
          {notice}
        </p>
      )}

      <div
        className="cs-tabs"
        aria-label="Activity filters"
      >
        {filters.map(([id, name]) => (
          <button
            type="button"
            key={id}
            aria-pressed={filter === id}
            className={
              filter === id ? "is-active" : ""
            }
            onClick={() => setFilter(id)}
          >
            {name}
          </button>
        ))}
      </div>

      {hasUnassignedYouTubeEvents && (
        <p className="cs-help">
          Older YouTube events without a channel
          appear under All Activities. Edit them
          to choose a channel.
        </p>
      )}

      <div className="cs-toolbar">
        <div className="cs-period">
          <button
            type="button"
            aria-label="Previous period"
            onClick={() => navigate(-1)}
          >
            ←
          </button>

          <button
            type="button"
            onClick={() => setSelected(dateKey())}
          >
            Today
          </button>

          <button
            type="button"
            aria-label="Next period"
            onClick={() => navigate(1)}
          >
            →
          </button>

          <h2>{periodTitle}</h2>
        </div>

        <label>
          View

          <select
            value={view}
            onChange={(event) =>
              setView(event.target.value)
            }
          >
            <option value="month">Month</option>
            <option value="week">Week</option>
            <option value="day">Day</option>
          </select>
        </label>

        <label className="cs-search">
          Search

          <input
            type="search"
            value={query}
            placeholder="Title, editor, or activity…"
            onChange={(event) =>
              setQuery(event.target.value)
            }
          />
        </label>
      </div>

      {data.loading ? (
        <p className="cs-empty" role="status">
          Loading calendar…
        </p>
      ) : (
        <div className="cs-calendar-scroll">
          <section
            className={`cs-calendar ${view}`}
            aria-label={`${view} calendar`}
          >
            {view !== "day" &&
              [
                "Mon",
                "Tue",
                "Wed",
                "Thu",
                "Fri",
                "Sat",
                "Sun",
              ].map((label) => (
                <div
                  className="cs-weekday"
                  key={label}
                >
                  {label}
                </div>
              ))}

            {days.map((day) => {
              const key = dateKey(day);

              const entries =
                eventsByDay.get(key) || [];

              const outsideMonth =
                day.getMonth() !==
                selectedDate.getMonth();

              const visibleEntries =
                view === "month"
                  ? entries.slice(0, 3)
                  : entries;

              return (
                <div
                  key={key}
                  className={[
                    "cs-day",
                    outsideMonth ? "muted" : "",
                    key === selected
                      ? "selected"
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <button
                    type="button"
                    className={`cs-day-number ${
                      key === dateKey()
                        ? "today"
                        : ""
                    }`}
                    aria-label={
                      `Select ${displayDate(key)}, ` +
                      `${entries.length} activities`
                    }
                    aria-pressed={key === selected}
                    onClick={() => setSelected(key)}
                  >
                    {day.getDate()}

                    {view === "day" &&
                      ` · ${day.toLocaleDateString(
                        "en-IN",
                        { weekday: "long" }
                      )}`}
                  </button>

                  {visibleEntries.map((item) => {
                    const content = (
                      <>
                        <strong>
                          {item.title}
                        </strong>

                        <span>
                          {item.time &&
                            `${item.time} · `}

                          {item.activity}

                          {item.activity ===
                            "Editing" &&
                            item.editor &&
                            ` · ${item.editor}`}
                        </span>
                      </>
                    );

                    if (item.href) {
                      return (
                        <Link
                          key={item.id}
                          className={`cs-event ${item.type}`}
                          to={item.href}
                          title={
                            `${item.title} · ` +
                            `${getEventLabel(item)} · ` +
                            item.activity
                          }
                        >
                          {content}
                        </Link>
                      );
                    }

                    return (
                      <button
                        type="button"
                        key={item.id}
                        className={`cs-event ${item.type}`}
                        onClick={() =>
                          editManualEvent(item)
                        }
                      >
                        {content}
                      </button>
                    );
                  })}

                  {view === "month" &&
                    entries.length > 3 && (
                      <button
                        type="button"
                        className="cs-more"
                        onClick={() =>
                          setSelected(key)
                        }
                      >
                        +{entries.length - 3} more
                      </button>
                    )}
                </div>
              );
            })}
          </section>
        </div>
      )}

      <section className="cs-agenda">
        <p className="cs-eyebrow">
          SELECTED DAY
        </p>

        <h2>{displayDate(selected)}</h2>

        {!data.loading &&
          selectedEvents.length === 0 && (
            <p className="cs-empty">
              No activities on this date.
              Add a video, story, or personal event.
            </p>
          )}

        {selectedEvents.map((item) => (
          <article
            className="cs-agenda-item"
            key={item.id}
          >
            <div>
              <span
                className={`cs-badge ${item.type}`}
              >
                {getEventLabel(item)}
              </span>

              <h3>{item.title}</h3>

              <p>
                {item.activity}

                {item.time &&
                  ` · ${item.time}`}

                {item.activity === "Editing" &&
                  item.editor &&
                  ` · Editor: ${item.editor}`}
              </p>

              {item.currentStatus && (
                <p className="cs-help">
                  Current status:{" "}
                  {item.currentStatus}
                </p>
              )}

              {item.notes && (
                <p className="cs-excerpt">
                  {item.notes}
                </p>
              )}

              {safeLink(item.link) && (
                <a
                  href={safeLink(item.link)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open reference ↗
                </a>
              )}
            </div>

            <div className="cs-card-actions">
              {item.href ? (
                <Link to={item.href}>
                  Open {getSourceLabel(item)} ↗
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      editManualEvent(item)
                    }
                  >
                    Edit event
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    className="cs-danger"
                    onClick={() =>
                      handleDelete(item)
                    }
                  >
                    Delete
                  </button>
                </>
              )}
            </div>
          </article>
        ))}
      </section>

      {form && (
        <CreativeDialog
          title={
            form.id
              ? "Edit calendar event"
              : "New personal event"
          }
          busy={busy}
          onClose={() => setForm(null)}
        >
          <form
            className="cs-form"
            onSubmit={handleSave}
          >
            <fieldset disabled={busy}>
              <label>
                Title

                <input
                  autoFocus
                  required
                  maxLength={200}
                  value={form.title}
                  onChange={(event) =>
                    updateField(
                      "title",
                      event.target.value
                    )
                  }
                />
              </label>

              <div className="cs-form-grid">
                <label>
                  Date

                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(event) =>
                      updateField(
                        "date",
                        event.target.value
                      )
                    }
                  />
                </label>

                <label>
                  Time (optional)

                  <input
                    type="time"
                    value={form.time}
                    onChange={(event) =>
                      updateField(
                        "time",
                        event.target.value
                      )
                    }
                  />
                </label>
              </div>

              {form.type === "youtube" && (
                <label>
                  Channel

                  <select
                    value={form.channelId || ""}
                    onChange={(event) =>
                      updateField(
                        "channelId",
                        event.target.value
                      )
                    }
                  >
                    <option value="">
                      Unassigned
                    </option>

                    {data.channels.map(
                      (channel) => (
                        <option
                          key={channel.id}
                          value={channel.id}
                        >
                          {channel.name}
                        </option>
                      )
                    )}
                  </select>
                </label>
              )}

              <label>
                Activity

                <input
                  value={form.activity}
                  onChange={(event) =>
                    updateField(
                      "activity",
                      event.target.value
                    )
                  }
                />
              </label>

              <label>
                Status

                <select
                  value={form.status}
                  onChange={(event) =>
                    updateField(
                      "status",
                      event.target.value
                    )
                  }
                >
                  {[
                    ...new Set([
                      "Idea",
                      "Planned",
                      "In progress",
                      "Ready",
                      "Published",
                      "Live",
                      "Completed",
                      form.status,
                    ]),
                  ].map((status) => (
                    <option
                      key={status}
                      value={status}
                    >
                      {status}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Notes

                <textarea
                  rows={4}
                  value={form.notes}
                  onChange={(event) =>
                    updateField(
                      "notes",
                      event.target.value
                    )
                  }
                />
              </label>

              <label>
                Link

                <input
                  type="url"
                  value={form.link}
                  placeholder="https://…"
                  onChange={(event) =>
                    updateField(
                      "link",
                      event.target.value
                    )
                  }
                />
              </label>
            </fieldset>

            {error && (
              <p
                className="cs-error"
                role="alert"
              >
                {error}
              </p>
            )}

            <footer className="cs-form-actions">
              <button
                type="button"
                disabled={busy}
                onClick={() => setForm(null)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="cs-primary"
                disabled={busy}
              >
                {busy ? "Saving…" : "Save event"}
              </button>
            </footer>
          </form>
        </CreativeDialog>
      )}
    </main>
  );
}