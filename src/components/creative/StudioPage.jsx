import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Link,
  useSearchParams,
} from "react-router-dom";

import useCreativeData from "../../hooks/useCreativeData";

import {
  CHANNELS,
  VIDEO_STAGES,
  STORY_STAGES,
  dateKey,
  displayDate,
  safeLink,
  newCreativeItem,
  changeStage,
  inStorySection,
  validateItem,
} from "../../services/creativeModel";

import {
  saveCreativeItem,
  deleteCreativeItem,
  saveChannels,
} from "../../services/creativeStore";

import CreativeDialog from "./CreativeDialog";
import StudioFlow from "./StudioFlow";

import "../../styles/CreativeStudio.css";

const STORY_SECTIONS = [
  ["ideas", "Story Ideas"],
  ["current", "Current Stories"],
  ["upcoming", "Upcoming Publishing"],
  ["published", "Published"],
];

export default function StudioPage({ kind }) {
  const data = useCreativeData();

  const youtube = kind === "youtube";

  const stages = youtube
    ? VIDEO_STAGES
    : STORY_STAGES;

  const items = youtube
    ? data.videos
    : data.stories;

  const [params, setParams] = useSearchParams();

  const itemId = params.get("item");

  const [channel, setChannel] = useState(
    CHANNELS[0].id
  );

  const [section, setSection] = useState("current");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [form, setForm] = useState(null);
  const [channelForm, setChannelForm] = useState(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Open a video or story selected from the calendar.
  useEffect(() => {
    if (!itemId || data.loading) {
      return;
    }

    const item = items.find(
      (value) => value.id === itemId
    );

    if (item) {
      setForm({
        ...newCreativeItem(kind),
        ...item,
        milestones: {
          ...item.milestones,
        },
      });

      if (youtube) {
        setChannel(item.channelId);
      }
    } else {
      setNotice("This item is no longer available.");
    }

    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete("item");
        return next;
      },
      { replace: true }
    );
  }, [
    itemId,
    data.loading,
    items,
    kind,
    youtube,
    setParams,
  ]);

  // Filter by channel, story section, status, and search.
  const visibleItems = useMemo(() => {
    return items
      .filter((item) => {
        const matchesSection = youtube
          ? item.channelId === channel
          : inStorySection(item, section);

        const matchesStatus =
          statusFilter === "all" ||
          statusFilter === item.status;

        const searchText = query.toLowerCase();

        const matchesSearch = [
          item.title,
          item.notes,
          item.editor,
        ].some((value) =>
          String(value || "")
            .toLowerCase()
            .includes(searchText)
        );

        return (
          matchesSection &&
          matchesStatus &&
          matchesSearch
        );
      })
      .sort((a, b) =>
        String(b.updatedAt || "").localeCompare(
          String(a.updatedAt || "")
        )
      );
  }, [
    items,
    youtube,
    channel,
    section,
    statusFilter,
    query,
  ]);

  const selectedItems = items.filter(
    (item) =>
      !youtube || item.channelId === channel
  );

  const totalCount = selectedItems.length;

  const publishedCount = selectedItems.filter(
    (item) => item.status === "Published"
  ).length;

  const upcomingCount = selectedItems.filter(
    (item) =>
      item.status !== "Published" &&
      item.plannedPublishDate >= dateKey()
  ).length;

  function updateField(name, value) {
    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function openNewItem() {
    setError("");

    setForm({
      ...newCreativeItem(kind, channel),
      id: crypto.randomUUID(),
      isNewDraft: true,
    });
  }

  function openItem(item) {
    setError("");

    setForm({
      ...newCreativeItem(kind, channel),
      ...item,
      milestones: {
        ...item.milestones,
      },
    });
  }

  async function handleSave(event) {
    event.preventDefault();

    const validation = validateItem(form, kind);

    if (validation) {
      setError(validation);
      return;
    }

    if (busy) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      await saveCreativeItem(kind, form);

      if (youtube) {
        setChannel(form.channelId);
      } else if (form.status === "Idea") {
        setSection("ideas");
      } else if (form.status === "Published") {
        setSection("published");
      } else {
        setSection("current");
      }

      setStatusFilter("all");
      setForm(null);

      setNotice(
        "Saved. Your calendar updates automatically."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(item) {
    const confirmed = window.confirm(
      `Delete “${item.title}” and its linked calendar activities?`
    );

    if (!confirmed) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      await deleteCreativeItem(kind, item.id);

      setNotice(
        "Deleted, including its linked calendar activities."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function openChannelSettings() {
    setError("");

    setChannelForm(
      data.channels.map((item) => ({
        ...item,
      }))
    );
  }

  async function handleChannelSave(event) {
    event.preventDefault();

    if (
      channelForm.some(
        (item) => !item.name.trim()
      )
    ) {
      setError("Enter a name for every channel.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      const updatedChannels = channelForm.map(
        (item) => ({
          id: item.id,
          name: item.name.trim(),
        })
      );

      await saveChannels(updatedChannels);

      setChannelForm(null);
      setNotice("Channel names updated.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="cs-scope cs-page">
      <header className="cs-header">
        <div>
          <p className="cs-eyebrow">
            YOUR CREATIVE WORKSPACE
          </p>

          <h1>
            {youtube
              ? "YouTube Studio"
              : "Story Studio"}
          </h1>

          <p>
            {youtube
              ? "From your first idea to the next upload."
              : "A home for every idea, chapter, and finished story."}
          </p>
        </div>

        <button
          type="button"
          className="cs-primary"
          disabled={
            data.loading || !data.user || busy
          }
          onClick={openNewItem}
        >
          + {youtube ? "New video" : "New story"}
        </button>
      </header>

      <nav
        className="cs-links"
        aria-label="Creative pages"
      >
        <Link to="/youtube-studio">
          YouTube Studio
        </Link>

        <Link to="/story-studio">
          Story Studio
        </Link>

        <Link to="/creative-calendar">
          Creative Calendar ↗
        </Link>
      </nav>

      {data.error && (
        <p className="cs-error" role="alert">
          {data.error}
        </p>
      )}

      {error && !form && !channelForm && (
        <p className="cs-error" role="alert">
          {error}
        </p>
      )}

      {notice && (
        <p className="cs-notice" role="status">
          {notice}
        </p>
      )}

      <section
        className="cs-tabs"
        aria-label={
          youtube ? "Channels" : "Story sections"
        }
      >
        {youtube
          ? data.channels.map((item) => (
              <button
                type="button"
                key={item.id}
                aria-pressed={channel === item.id}
                className={
                  channel === item.id
                    ? "is-active"
                    : ""
                }
                onClick={() => {
                  setChannel(item.id);
                  setStatusFilter("all");
                }}
              >
                {item.name}

                <span>
                  {
                    items.filter(
                      (video) =>
                        video.channelId === item.id
                    ).length
                  }
                </span>
              </button>
            ))
          : STORY_SECTIONS.map(([id, name]) => (
              <button
                type="button"
                key={id}
                aria-pressed={section === id}
                className={
                  section === id ? "is-active" : ""
                }
                onClick={() => {
                  setSection(id);
                  setStatusFilter("all");
                }}
              >
                {name}

                <span>
                  {
                    items.filter((item) =>
                      inStorySection(item, id)
                    ).length
                  }
                </span>
              </button>
            ))}

        {youtube && (
          <button
            type="button"
            className="cs-text-button"
            disabled={
              data.loading || !data.user || busy
            }
            onClick={openChannelSettings}
          >
            Rename channels
          </button>
        )}
      </section>

      {!youtube && (
        <p className="cs-help">
          A story with a future publishing date can
          appear in Current Stories and Upcoming
          Publishing. It is the same story, saved once.
        </p>
      )}

      <StudioFlow
        kind={kind}
        items={items}
        stages={stages}
        channel={channel}
        onOpen={openItem}
        onNotice={setNotice}
      />

      <section className="cs-summary">
        <div>
          <strong>{totalCount}</strong>

          <span>
            {youtube
              ? "Channel videos"
              : "Total stories"}
          </span>
        </div>

        <div>
          <strong>{publishedCount}</strong>
          <span>Published</span>
        </div>

        <div>
          <strong>{upcomingCount}</strong>
          <span>Upcoming releases</span>
        </div>
      </section>

      <div className="cs-toolbar">
        <label className="cs-search">
          Search

          <input
            type="search"
            value={query}
            onChange={(event) =>
              setQuery(event.target.value)
            }
            placeholder={
              youtube
                ? "Video, editor, or notes…"
                : "Story title or notes…"
            }
          />
        </label>

        <label>
          Status

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value)
            }
          >
            <option value="all">
              All statuses
            </option>

            {stages.map((stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>
        </label>

        <span className="cs-help">
          {visibleItems.length} shown
        </span>
      </div>

      {data.loading ? (
        <p className="cs-empty" role="status">
          Loading your workspace…
        </p>
      ) : visibleItems.length === 0 ? (
        <div className="cs-empty">
          <h2>
            No {youtube ? "videos" : "stories"} here yet
          </h2>

          <p>
            Add an idea, or change your search and filters.
          </p>
        </div>
      ) : (
        <section
          className="cs-cards"
          aria-label={youtube ? "Videos" : "Stories"}
        >
          {visibleItems.map((item) => (
            <article
              className="cs-card"
              key={item.id}
            >
              <div className="cs-card-top">
                <span
                  className={`cs-badge ${
                    youtube ? "youtube" : "story"
                  }`}
                >
                  {item.status}
                </span>

                <span className="cs-help">
                  {youtube
                    ? data.channels.find(
                        (value) =>
                          value.id === item.channelId
                      )?.name
                    : "Story"}
                </span>
              </div>

              <h2>{item.title}</h2>

              {youtube && (
                <p>
                  <span className="cs-help">
                    Editor / Profile
                  </span>

                  <br />

                  <strong>
                    {item.editor || "Not assigned"}
                  </strong>
                </p>
              )}

              <p>
                <span className="cs-help">
                  {item.status === "Published"
                    ? "Published on"
                    : "Planned publishing"}
                </span>

                <br />

                {displayDate(
                  item.status === "Published"
                    ? item.milestones?.Published
                    : item.plannedPublishDate
                )}
              </p>

              {item.notes && (
                <p className="cs-excerpt">
                  {item.notes}
                </p>
              )}

              <div className="cs-card-actions">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openItem(item)}
                >
                  Edit / Update status
                </button>

                {safeLink(item.link) && (
                  <a
                    href={safeLink(item.link)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open link ↗
                  </a>
                )}

                <button
                  type="button"
                  disabled={busy}
                  className="cs-danger"
                  onClick={() => handleDelete(item)}
                  aria-label={`Delete ${item.title}`}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {form && (
        <CreativeDialog
          title={`${
            form.isNewDraft ? "New" : "Edit"
          } ${youtube ? "video" : "story"}`}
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
                {youtube && (
                  <label>
                    Channel

                    <select
                      value={form.channelId}
                      onChange={(event) =>
                        updateField(
                          "channelId",
                          event.target.value
                        )
                      }
                    >
                      {data.channels.map((item) => (
                        <option
                          value={item.id}
                          key={item.id}
                        >
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label>
                  Status

                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm((current) =>
                        changeStage(
                          current,
                          event.target.value
                        )
                      )
                    }
                  >
                    {stages.map((stage) => (
                      <option
                        key={stage}
                        value={stage}
                      >
                        {stage}
                      </option>
                    ))}
                  </select>
                </label>

                {youtube && (
                  <label>
                    Editor / Profile

                    <input
                      value={form.editor}
                      maxLength={100}
                      placeholder="e.g. Mani"
                      onChange={(event) =>
                        updateField(
                          "editor",
                          event.target.value
                        )
                      }
                    />
                  </label>
                )}

                <label>
                  Planned publishing date

                  <input
                    type="date"
                    value={form.plannedPublishDate || ""}
                    onChange={(event) =>
                      updateField(
                        "plannedPublishDate",
                        event.target.value
                      )
                    }
                  />
                </label>
              </div>

              <label>
                Notes / {youtube ? "script" : "story content"}

                <textarea
                  rows={5}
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
                Reference or published link

                <input
                  type="url"
                  placeholder="https://…"
                  value={form.link}
                  onChange={(event) =>
                    updateField(
                      "link",
                      event.target.value
                    )
                  }
                />
              </label>

              <div className="cs-dates">
                <h3>Activity dates</h3>

                <p className="cs-help">
                  Changing status sets its date to today
                  if empty. Adjust dates here. Earlier
                  stages remain in your calendar; clear
                  an optional date to remove its marker.
                </p>

                <div className="cs-form-grid">
                  {stages.map((stage) => (
                    <label key={stage}>
                      {stage === "Published"
                        ? "Actual publishing date"
                        : stage === "Completed"
                        ? "Completion date"
                        : stage}

                      <input
                        type="date"
                        required={form.status === stage}
                        max={
                          stage === "Published"
                            ? dateKey()
                            : undefined
                        }
                        value={
                          form.milestones?.[stage] || ""
                        }
                        onChange={(event) =>
                          updateField("milestones", {
                            ...form.milestones,
                            [stage]: event.target.value,
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              </div>
            </fieldset>

            {error && (
              <p className="cs-error" role="alert">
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
                {busy ? "Saving…" : "Save changes"}
              </button>
            </footer>
          </form>
        </CreativeDialog>
      )}

      {channelForm && (
        <CreativeDialog
          title="Name your three channels"
          busy={busy}
          onClose={() => setChannelForm(null)}
        >
          <form
            className="cs-form"
            onSubmit={handleChannelSave}
          >
            <fieldset disabled={busy}>
              {channelForm.map((item, index) => (
                <label key={item.id}>
                  Channel {index + 1}

                  <input
                    required
                    maxLength={60}
                    value={item.name}
                    onChange={(event) =>
                      setChannelForm((current) =>
                        current.map((value) =>
                          value.id === item.id
                            ? {
                                ...value,
                                name: event.target.value,
                              }
                            : value
                        )
                      )
                    }
                  />
                </label>
              ))}
            </fieldset>

            <p className="cs-help">
              Renaming keeps every video and calendar
              activity linked to the same channel.
            </p>

            {error && (
              <p className="cs-error" role="alert">
                {error}
              </p>
            )}

            <footer className="cs-form-actions">
              <button
                type="button"
                disabled={busy}
                onClick={() => setChannelForm(null)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="cs-primary"
                disabled={busy}
              >
                {busy ? "Saving…" : "Save names"}
              </button>
            </footer>
          </form>
        </CreativeDialog>
      )}
    </main>
  );
}