import { useMemo, useState } from "react";
import { Check, Edit3, HandCoins, PiggyBank, Plus, Trash2 } from "lucide-react";
import {
  MONEY_COLLECTIONS,
  deleteMoneyItem,
  saveMoneyItem,
  sumAmounts,
  useMoneyCollection,
} from "../../services/moneyStore";
import { formatCurrency, formatDisplayDate, getTodayLocalDateKey } from "../../utils/calculations";
import "../../styles/Money.css";
import Modal from "../../components/common/GlassModal";

const GOAL_EMOJIS = ["📱", "💻", "🏍️", "🚗", "🏠", "✈️", "🎓", "💍", "🎁", "🛡️"];
const emptyGoal = { name: "", emoji: "📱", target: "", saved: "", deadline: "" };
const emptyLend = { person: "", type: "lent", amount: "", date: getTodayLocalDateKey(), note: "" };

export default function Savings() {
  const [goals, goalsLoading] = useMoneyCollection(MONEY_COLLECTIONS.savingsGoals);
  const [records, recordsLoading] = useMoneyCollection(MONEY_COLLECTIONS.lendBorrow);

  const [goalForm, setGoalForm] = useState(null);
  const [addTo, setAddTo] = useState(null);
  const [addAmount, setAddAmount] = useState("");
  const [lendForm, setLendForm] = useState(null);
  const [lendTab, setLendTab] = useState("open");
  const [error, setError] = useState("");

  const sortedGoals = useMemo(
    () => [...goals].sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || ""))),
    [goals]
  );

  const lendRows = useMemo(() => {
    const list = [...records].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (lendTab === "open") return list.filter((r) => !r.settled);
    if (lendTab === "settled") return list.filter((r) => r.settled);
    return list;
  }, [records, lendTab]);

  const open = records.filter((r) => !r.settled);
  const owedToMe = sumAmounts(open.filter((r) => r.type === "lent"));
  const iOwe = sumAmounts(open.filter((r) => r.type === "borrowed"));

  async function saveGoal(event) {
    event.preventDefault();
    if (!goalForm.name.trim()) return setError("Enter what you are saving for.");
    if (!(Number(goalForm.target) > 0)) return setError("Enter the target amount.");
    await saveMoneyItem(MONEY_COLLECTIONS.savingsGoals, {
      id: goalForm.id,
      name: goalForm.name.trim(),
      emoji: goalForm.emoji,
      target: Number(goalForm.target),
      saved: Math.max(0, Number(goalForm.saved) || 0),
      deadline: goalForm.deadline || "",
      createdAt: goalForm.createdAt || new Date().toISOString(),
    });
    setGoalForm(null);
  }

  async function saveAdd(event) {
    event.preventDefault();
    const amount = Number(addAmount);
    if (!amount) return;
    await saveMoneyItem(MONEY_COLLECTIONS.savingsGoals, {
      ...addTo,
      saved: Math.max(0, (Number(addTo.saved) || 0) + amount),
    });
    setAddTo(null);
    setAddAmount("");
  }

  async function saveLend(event) {
    event.preventDefault();
    if (!lendForm.person.trim()) return setError("Enter the person's name.");
    if (!(Number(lendForm.amount) > 0)) return setError("Enter the amount.");
    await saveMoneyItem(MONEY_COLLECTIONS.lendBorrow, {
      id: lendForm.id,
      person: lendForm.person.trim(),
      type: lendForm.type,
      amount: Number(lendForm.amount),
      date: lendForm.date || getTodayLocalDateKey(),
      note: lendForm.note.trim(),
      settled: Boolean(lendForm.settled),
      createdAt: lendForm.createdAt || new Date().toISOString(),
    });
    setLendForm(null);
  }

  const openGoal = (goal) => {
    setError("");
    setGoalForm(goal ? { ...emptyGoal, ...goal } : { ...emptyGoal });
  };
  const openLend = (record) => {
    setError("");
    setLendForm(record ? { ...emptyLend, ...record } : { ...emptyLend, date: getTodayLocalDateKey() });
  };

  return (
    <div className="finance-page page-container money-page">
      <div className="page-header">
        <div className="page-header-left">
          <div className="page-header-icon"><PiggyBank size={23} /></div>
          <div>
            <h1 className="page-title">Savings & Lending</h1>
            <p className="page-subtitle">Save for your goals and track money you lent or borrowed.</p>
          </div>
        </div>
        <button type="button" className="primary-button primary-btn" onClick={() => openGoal(null)}>
          <Plus size={18} /> New Goal
        </button>
      </div>

      {/* SAVINGS GOALS */}
      <section className="money-page">
        <h2 className="section-title">Savings goals</h2>
        {goalsLoading ? (
          <div className="page-loading" role="status">Loading…</div>
        ) : sortedGoals.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><PiggyBank size={26} /></div>
            <h3 className="empty-state-title">Start your first savings goal</h3>
            <p className="empty-state-text">Like "New phone ₹20,000". Add money to it whenever you save.</p>
            <button type="button" className="primary-button primary-btn" onClick={() => openGoal(null)}>
              <Plus size={18} /> New Goal
            </button>
          </div>
        ) : (
          <div className="goal-grid">
            {sortedGoals.map((goal) => {
              const saved = Number(goal.saved) || 0;
              const target = Number(goal.target) || 0;
              const percent = target ? Math.min(100, (saved / target) * 100) : 0;
              const done = saved >= target && target > 0;
              return (
                <section key={goal.id} className="pm-card goal-card">
                  <div className="goal-head">
                    <span className="goal-emoji" aria-hidden="true">{goal.emoji || "🎯"}</span>
                    <div>
                      <h3>{goal.name}</h3>
                      <small>{goal.deadline ? `By ${formatDisplayDate(goal.deadline)}` : "No deadline"}</small>
                    </div>
                  </div>
                  <div className="pm-progress">
                    <span className={done ? "pm-level-ok" : ""} style={{ width: `${percent}%` }} />
                  </div>
                  <div className="goal-numbers">
                    <span><strong>{formatCurrency(saved)}</strong> saved</span>
                    <span>{done ? "🎉 Goal reached!" : `${formatCurrency(Math.max(0, target - saved))} left`}</span>
                  </div>
                  <div className="goal-actions">
                    <button type="button" className="primary-button" onClick={() => { setAddTo(goal); setAddAmount(""); }}>
                      <Plus size={15} /> Add money
                    </button>
                    <button type="button" className="secondary-button" onClick={() => openGoal(goal)} aria-label={`Edit ${goal.name}`}>
                      <Edit3 size={15} />
                    </button>
                    <button
                      type="button"
                      className="delete-button"
                      aria-label={`Delete ${goal.name}`}
                      onClick={() => window.confirm(`Delete goal "${goal.name}"?`) && deleteMoneyItem(MONEY_COLLECTIONS.savingsGoals, goal.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </section>

      {/* LEND / BORROW */}
      <section className="pm-card goal-card">
        <div className="section-header">
          <div>
            <h2 className="section-title"><HandCoins size={18} style={{ verticalAlign: "-3px", marginRight: 8 }} />Lend & borrow</h2>
            <p className="section-description">Who owes you, and who you owe.</p>
          </div>
          <button type="button" className="primary-button primary-btn" onClick={() => openLend(null)}>
            <Plus size={16} /> Add
          </button>
        </div>

        <div className="money-summary">
          <div><small>People owe you</small><strong className="pm-text-ok">{formatCurrency(owedToMe)}</strong></div>
          <div><small>You owe</small><strong className="pm-text-over">{formatCurrency(iOwe)}</strong></div>
        </div>

        <div className="lend-tabs" role="tablist">
          {[["open", "Not settled"], ["settled", "Settled"], ["all", "All"]].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={lendTab === id} className={`money-chip ${lendTab === id ? "is-active" : ""}`} onClick={() => setLendTab(id)}>
              {label}
            </button>
          ))}
        </div>

        {recordsLoading ? null : lendRows.length === 0 ? (
          <p className="section-description">Nothing here. Tap “Add” to record money you lent or borrowed.</p>
        ) : (
          <ul className="lend-list">
            {lendRows.map((r) => (
              <li key={r.id} className={`lend-item ${r.settled ? "is-settled" : ""}`}>
                <span className={`lend-icon ${r.type === "lent" ? "is-lent" : "is-borrowed"}`} aria-hidden="true">
                  {r.type === "lent" ? "⬆️" : "⬇️"}
                </span>
                <div>
                  <h4>{r.type === "lent" ? `${r.person} owes you` : `You owe ${r.person}`}</h4>
                  <small>
                    {formatDisplayDate(r.date)}
                    {r.note ? ` · ${r.note}` : ""}
                    {r.settled ? " · settled" : ""}
                  </small>
                </div>
                <strong className={r.type === "lent" ? "pm-text-ok" : "pm-text-over"}>{formatCurrency(r.amount)}</strong>
                <div className="goal-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => saveMoneyItem(MONEY_COLLECTIONS.lendBorrow, { ...r, settled: !r.settled })}
                    aria-label={r.settled ? "Mark not settled" : "Mark settled"}
                  >
                    <Check size={15} /> {r.settled ? "Undo" : "Paid"}
                  </button>
                  <button type="button" className="secondary-button" onClick={() => openLend(r)} aria-label="Edit">
                    <Edit3 size={15} />
                  </button>
                  <button
                    type="button"
                    className="delete-button"
                    aria-label="Delete"
                    onClick={() => window.confirm("Delete this record?") && deleteMoneyItem(MONEY_COLLECTIONS.lendBorrow, r.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {goalForm && (
        <Modal small title={goalForm.id ? "Edit goal" : "New savings goal"} onClose={() => setGoalForm(null)} onSubmit={saveGoal} error={error}>
          <div className="money-field">
            <span>Icon</span>
            <div className="quick-add">
              {GOAL_EMOJIS.map((e) => (
                <button key={e} type="button" className={goalForm.emoji === e ? "money-chip is-active" : ""} onClick={() => setGoalForm({ ...goalForm, emoji: e })} aria-pressed={goalForm.emoji === e}>
                  {e}
                </button>
              ))}
            </div>
          </div>
          <label className="money-field"><span>Saving for</span><input value={goalForm.name} onChange={(e) => setGoalForm({ ...goalForm, name: e.target.value })} placeholder="New phone" maxLength={50} /></label>
          <div className="money-form-grid">
            <label className="money-field"><span>Target (₹)</span><input type="number" min="1" value={goalForm.target} onChange={(e) => setGoalForm({ ...goalForm, target: e.target.value })} placeholder="20000" /></label>
            <label className="money-field"><span>Saved so far (₹)</span><input type="number" min="0" value={goalForm.saved} onChange={(e) => setGoalForm({ ...goalForm, saved: e.target.value })} placeholder="0" /></label>
          </div>
          <label className="money-field"><span>Deadline (optional)</span><input type="date" value={goalForm.deadline} onChange={(e) => setGoalForm({ ...goalForm, deadline: e.target.value })} /></label>
        </Modal>
      )}

      {addTo && (
        <Modal small title={`Add money: ${addTo.name}`} onClose={() => setAddTo(null)} onSubmit={saveAdd}>
          <label className="money-field">
            <span>Amount (₹) — use a minus to take money out</span>
            <input type="number" step="1" value={addAmount} onChange={(e) => setAddAmount(e.target.value)} placeholder="1000" autoFocus />
          </label>
        </Modal>
      )}

      {lendForm && (
        <Modal small title={lendForm.id ? "Edit record" : "Lend or borrow"} onClose={() => setLendForm(null)} onSubmit={saveLend} error={error}>
          <div className="lend-tabs">
            <button type="button" className={`money-chip ${lendForm.type === "lent" ? "is-active" : ""}`} onClick={() => setLendForm({ ...lendForm, type: "lent" })}>I gave money</button>
            <button type="button" className={`money-chip ${lendForm.type === "borrowed" ? "is-active" : ""}`} onClick={() => setLendForm({ ...lendForm, type: "borrowed" })}>I took money</button>
          </div>
          <label className="money-field"><span>Person</span><input value={lendForm.person} onChange={(e) => setLendForm({ ...lendForm, person: e.target.value })} placeholder="Ravi" maxLength={40} /></label>
          <div className="money-form-grid">
            <label className="money-field"><span>Amount (₹)</span><input type="number" min="1" value={lendForm.amount} onChange={(e) => setLendForm({ ...lendForm, amount: e.target.value })} placeholder="500" /></label>
            <label className="money-field"><span>Date</span><input type="date" value={lendForm.date} onChange={(e) => setLendForm({ ...lendForm, date: e.target.value })} /></label>
          </div>
          <label className="money-field"><span>Note (optional)</span><input value={lendForm.note} onChange={(e) => setLendForm({ ...lendForm, note: e.target.value })} placeholder="Lunch money" maxLength={80} /></label>
        </Modal>
      )}
    </div>
  );
}
