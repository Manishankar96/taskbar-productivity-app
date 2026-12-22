import { ArrowRight, BellRing } from "lucide-react";
import { formatDisplayDate, getTodayLocalDateKey } from "../../utils/calculations";

export const BOARD_COLUMNS = [
  { status: "Applied", label: "Applied", emoji: "📨" },
  { status: "Under Review", label: "Under review", emoji: "👀" },
  { status: "Interview", label: "Interview", emoji: "🎤" },
  { status: "Selected", label: "Offer", emoji: "🎉" },
];

const CLOSED = ["Rejected", "Withdrawn"];

// Applications that need a follow-up today or earlier.
export function dueFollowUps(applications, today = getTodayLocalDateKey()) {
  return applications.filter(
    (a) => a.followUpDate && a.followUpDate <= today && !CLOSED.includes(a.status) && a.status !== "Selected"
  );
}

export function FollowUpAlert({ applications, onDone }) {
  const due = dueFollowUps(applications);
  if (!due.length) return null;
  const today = getTodayLocalDateKey();
  return (
    <div className="jobs-followups" role="status">
      <BellRing size={18} aria-hidden="true" />
      <div>
        <strong>Follow up today</strong>
        <ul>
          {due.map((a) => (
            <li key={a.id}>
              <span>
                {a.company}
                {a.role ? ` – ${a.role}` : ""}
                {a.followUpDate < today ? ` (since ${formatDisplayDate(a.followUpDate)})` : ""}
              </span>
              <button type="button" onClick={() => onDone(a)}>
                Done
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function JobBoard({ applications, onMove }) {
  const closed = applications.filter((a) => CLOSED.includes(a.status));
  const today = getTodayLocalDateKey();

  return (
    <div className="jobs-board-wrap">
      <div className="jobs-board">
        {BOARD_COLUMNS.map((column, index) => {
          const cards = applications.filter((a) => a.status === column.status);
          const next = BOARD_COLUMNS[index + 1];
          return (
            <section key={column.status} className={`jobs-column jobs-column-${index}`} aria-label={column.label}>
              <header>
                <span>
                  {column.emoji} {column.label}
                </span>
                <b>{cards.length}</b>
              </header>
              {cards.length === 0 && <p className="jobs-empty">Empty</p>}
              {cards.map((a) => (
                <article key={a.id} className="jobs-card">
                  <strong>{a.company || "Company"}</strong>
                  {a.role && <span>{a.role}</span>}
                  <small>
                    {a.appliedDate ? `Applied ${formatDisplayDate(a.appliedDate)}` : "No date"}
                    {a.followUpDate && (
                      <em className={a.followUpDate <= today ? "is-due" : ""}> · Follow up {formatDisplayDate(a.followUpDate)}</em>
                    )}
                  </small>
                  <div className="jobs-card-actions">
                    {next && (
                      <button type="button" onClick={() => onMove(a, next.status)}>
                        {next.label} <ArrowRight size={13} />
                      </button>
                    )}
                    {column.status !== "Selected" && (
                      <button type="button" className="jobs-reject" onClick={() => onMove(a, "Rejected")}>
                        Rejected
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </section>
          );
        })}
      </div>
      {closed.length > 0 && (
        <p className="jobs-closed">
          Closed: {closed.length} ({closed.filter((a) => a.status === "Rejected").length} rejected,{" "}
          {closed.filter((a) => a.status === "Withdrawn").length} withdrawn). See them in the list view.
        </p>
      )}
    </div>
  );
}
