import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, Clapperboard, Lightbulb, Play, Plus } from "lucide-react";
import { CHANNELS, changeStage, dateKey, newCreativeItem, parseDay } from "../../services/creativeModel";
import { saveCreativeItem } from "../../services/creativeStore";

const STUCK_DAYS = 5;

const STAGE_EMOJI = {
  "Idea Ready": "💡",
  "Voice-over": "🎙️",
  Editing: "✂️",
  Ready: "✅",
  Published: "🚀",
  Idea: "💡",
  Started: "✍️",
  "In Progress": "📝",
  Completed: "✔️",
  "Ready to Publish": "📦",
};

function daysInStage(item) {
  const since = parseDay(item.milestones?.[item.status]);
  if (!since) return 0;
  const today = parseDay(dateKey());
  return Math.round((today - since) / 86400000);
}

// Ideas box + flow board (tap a card to move it to the next step).
export default function StudioFlow({ kind, items, stages, channel, onOpen, onNotice }) {
  const youtube = kind === "youtube";
  const [idea, setIdea] = useState("");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const scoped = useMemo(
    () => (youtube ? items.filter((item) => item.channelId === channel) : items),
    [items, youtube, channel]
  );

  const ideaStage = stages[0];
  const flowStages = stages.slice(1);
  const ideas = scoped.filter((item) => item.status === ideaStage);

  const alerts = useMemo(() => {
    const list = scoped
      .filter((item) => item.status !== "Published" && item.status !== ideaStage)
      .map((item) => ({ item, days: daysInStage(item) }))
      .filter(({ days }) => days >= STUCK_DAYS)
      .map(({ item, days }) => ({
        key: item.id,
        text: `"${item.title}" is stuck in ${item.status} for ${days} days.`,
        item,
      }));
    if (youtube && scoped.length && !scoped.some((item) => item.status === "Ready")) {
      list.push({ key: "nothing-ready", text: "Nothing is ready to publish this week." });
    }
    return list;
  }, [scoped, youtube, ideaStage]);

  async function run(id, task) {
    setBusyId(id);
    setError("");
    try {
      await task();
    } catch (err) {
      setError(err.message || "Could not save. Try again.");
    } finally {
      setBusyId("");
    }
  }

  function addIdea(event) {
    event.preventDefault();
    const title = idea.trim();
    if (!title) return;
    run("new", async () => {
      await saveCreativeItem(kind, { ...newCreativeItem(kind, channel), title });
      setIdea("");
    });
  }

  const moveNext = (item) => {
    const next = stages[stages.indexOf(item.status) + 1];
    if (!next) return;
    run(item.id, async () => {
      await saveCreativeItem(kind, changeStage(item, next));
      onNotice?.(`"${item.title}" moved to ${next}.`);
    });
  };

  const storyToVideo = (item) =>
    run(item.id, async () => {
      await saveCreativeItem("youtube", {
        ...newCreativeItem("youtube", CHANNELS[0].id),
        title: item.title,
        notes: "Made from a finished story.",
      });
      await saveCreativeItem("story", { ...item, videoCreated: true });
      onNotice?.(`Video idea "${item.title}" added to YouTube Studio.`);
    });

  return (
    <section className="sf-wrap" aria-label="Ideas and flow">
      {alerts.length > 0 && (
        <div className="sf-alerts">
          {alerts.map((alert) => (
            <div key={alert.key} className="sf-alert">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>{alert.text}</span>
              {alert.item && (
                <button type="button" onClick={() => moveNext(alert.item)} disabled={busyId === alert.item.id}>
                  Move on <ArrowRight size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="sf-ideas pm-card">
        <div className="sf-head">
          <Lightbulb size={20} aria-hidden="true" />
          <div>
            <h2>Ideas box</h2>
            <p>
              Write an idea in one line{youtube ? ` for ${CHANNELS.find((c) => c.id === channel)?.name || "this channel"}` : ""}. Tap
              “Start” when you begin.
            </p>
          </div>
        </div>
        <form className="sf-idea-form" onSubmit={addIdea}>
          <input
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            placeholder={youtube ? "Village ghost story video" : "A boy who finds a talking clock"}
            aria-label="New idea"
            maxLength={140}
          />
          <button type="submit" className="cs-primary" disabled={!idea.trim() || busyId === "new"}>
            <Plus size={16} /> Add idea
          </button>
        </form>
        {error && <p className="cs-error" role="alert">{error}</p>}
        {ideas.length === 0 ? (
          <p className="sf-empty">No ideas yet. Add one above.</p>
        ) : (
          <ul className="sf-idea-list">
            {ideas.map((item) => (
              <li key={item.id}>
                <button type="button" className="sf-link" onClick={() => onOpen(item)}>
                  💡 {item.title}
                </button>
                <button type="button" className="sf-start" onClick={() => moveNext(item)} disabled={busyId === item.id}>
                  <Play size={14} /> Start
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="sf-board" role="list" aria-label={`${youtube ? "Video" : "Story"} flow`}>
        {flowStages.map((stage) => {
          const cards = scoped.filter((item) => item.status === stage);
          const last = stage === stages[stages.length - 1];
          return (
            <div key={stage} className="sf-column" role="listitem">
              <div className="sf-column-head">
                <span>
                  {STAGE_EMOJI[stage] || "•"} {stage}
                </span>
                <b>{cards.length}</b>
              </div>
              {cards.length === 0 && <p className="sf-empty">Empty</p>}
              {cards.map((item) => {
                const days = daysInStage(item);
                const next = stages[stages.indexOf(stage) + 1];
                return (
                  <article key={item.id} className={`sf-card ${days >= STUCK_DAYS && !last ? "is-stuck" : ""}`}>
                    <button type="button" className="sf-link" onClick={() => onOpen(item)}>
                      {item.title}
                    </button>
                    <small>{days === 0 ? "Today" : `${days} day${days === 1 ? "" : "s"} here`}</small>
                    {next && (
                      <button type="button" className="sf-next" onClick={() => moveNext(item)} disabled={busyId === item.id}>
                        {STAGE_EMOJI[next]} {next} <ArrowRight size={13} />
                      </button>
                    )}
                    {!youtube && ["Completed", "Ready to Publish", "Published"].includes(stage) && (
                      item.videoCreated ? (
                        <small className="sf-done">🎬 Video idea made</small>
                      ) : (
                        <button type="button" className="sf-next sf-video" onClick={() => storyToVideo(item)} disabled={busyId === item.id}>
                          <Clapperboard size={13} /> Story → Video
                        </button>
                      )
                    )}
                  </article>
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );
}
