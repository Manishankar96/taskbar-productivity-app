import { useEffect, useMemo, useState } from "react";
import { Bell, CreditCard, Edit3, Plus, ShieldCheck, Trash2, Wallet, X } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import CreditCardVisual from "../../components/money/CreditCardVisual";
import {
  CARD_COLORS,
  CARD_NETWORKS,
  MONEY_COLLECTIONS,
  cardColor,
  cardLabel,
  cardUsage,
  cleanLast4,
  daysUntil,
  deleteMoneyItem,
  lastBillDate,
  nextDueDate,
  ordinal,
  saveMoneyItem,
  shortDate,
  useMoneyCollection,
  usageLevel,
} from "../../services/moneyStore";
import { enableCardReminders, syncCardReminders } from "../../services/cardReminders";
import { formatCurrency, formatDisplayDate, getTodayLocalDateKey } from "../../utils/calculations";
import "../../styles/Money.css";
import MoneyModal from "../../components/common/GlassModal";

const emptyCard = {
  name: "",
  bank: "",
  network: "Visa",
  last4: "",
  limit: "",
  billDay: "",
  dueDay: "",
  color: "red",
  reminders: true,
};

function dueText(days) {
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `${days} days left`;
}

export default function Cards() {
  const [cards, cardsLoading] = useMoneyCollection(MONEY_COLLECTIONS.cards);
  const [expenses] = useMoneyCollection(MONEY_COLLECTIONS.expenses);
  const [payments] = useMoneyCollection(MONEY_COLLECTIONS.cardPayments);

  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [payFor, setPayFor] = useState(null);
  const [payAmount, setPayAmount] = useState("");
  const [notice, setNotice] = useState("");

  const sortedCards = useMemo(
    () => [...cards].sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || ""))),
    [cards]
  );

  const rows = useMemo(
    () =>
      sortedCards.map((card) => {
        const usage = cardUsage(card, expenses, payments);
        const due = card.billDay && card.dueDay ? nextDueDate(card) : null;
        const daysLeft = due ? daysUntil(due) : null;
        const billToday = card.billDay ? daysUntil(lastBillDate(card)) === 0 : false;
        const recent = expenses
          .filter((e) => e.cardId === card.id)
          .sort((a, b) => String(b.date).localeCompare(String(a.date)))
          .slice(0, 4);
        return { card, usage, due, daysLeft, billToday, recent };
      }),
    [sortedCards, expenses, payments]
  );

  const totals = useMemo(() => {
    const limit = rows.reduce((t, r) => t + r.usage.limit, 0);
    const used = rows.reduce((t, r) => t + r.usage.used, 0);
    return { limit, used, left: Math.max(0, limit - used) };
  }, [rows]);

  // Bills to pay soon (within 3 days) or bill made today.
  const alerts = rows.filter((r) => r.usage.used > 0 && r.due && (r.billToday || r.daysLeft <= 3));

  useEffect(() => {
    if (!cardsLoading) syncCardReminders(cards, expenses, payments);
  }, [cards, expenses, payments, cardsLoading]);

  function openForm(card) {
    setError("");
    setForm(card ? { ...emptyCard, ...card } : { ...emptyCard, color: CARD_COLORS[cards.length % CARD_COLORS.length].id });
  }

  function update(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function saveCard(event) {
    event.preventDefault();
    const last4 = cleanLast4(form.last4);
    const billDay = Number(form.billDay);
    const dueDay = Number(form.dueDay);
    if (!form.name.trim() && !form.bank.trim()) return setError("Enter a card name or bank name.");
    if (last4.length !== 4) return setError("Enter exactly the last 4 digits.");
    if (!(Number(form.limit) > 0)) return setError("Enter the credit limit.");
    if (!(billDay >= 1 && billDay <= 31)) return setError("Bill date must be a day from 1 to 31.");
    if (!(dueDay >= 1 && dueDay <= 31)) return setError("Due date must be a day from 1 to 31.");
    await saveMoneyItem(MONEY_COLLECTIONS.cards, {
      id: form.id,
      name: form.name.trim(),
      bank: form.bank.trim(),
      network: form.network,
      last4,
      limit: Number(form.limit),
      billDay,
      dueDay,
      color: form.color,
      reminders: form.reminders !== false,
      createdAt: form.createdAt || new Date().toISOString(),
    });
    setForm(null);
  }

  async function removeCard(card) {
    if (!window.confirm(`Delete ${cardLabel(card)}? Expenses paid with it stay in Expenses.`)) return;
    await deleteMoneyItem(MONEY_COLLECTIONS.cards, card.id);
  }

  function openPay(row) {
    setPayFor(row.card);
    setPayAmount(String(Math.round(row.usage.used * 100) / 100 || ""));
  }

  async function savePayment(event) {
    event.preventDefault();
    const amount = Number(payAmount);
    if (!(amount > 0)) return;
    await saveMoneyItem(MONEY_COLLECTIONS.cardPayments, {
      cardId: payFor.id,
      amount,
      date: getTodayLocalDateKey(),
      createdAt: new Date().toISOString(),
    });
    setNotice(`${formatCurrency(amount)} paid on ${cardLabel(payFor)}.`);
    setPayFor(null);
  }

  async function turnOnReminders() {
    const ok = await enableCardReminders();
    if (ok) {
      await syncCardReminders(cards, expenses, payments);
      setNotice("Bill reminders are on for this phone.");
    } else {
      setNotice("Allow notifications for Taskbar in your phone settings.");
    }
  }

  return (
    <div className="finance-page page-container money-page">
      <div className="page-header">
        <div className="page-header-left">
          <div className="page-header-icon">
            <CreditCard size={23} />
          </div>
          <div>
            <h1 className="page-title">My Cards</h1>
            <p className="page-subtitle">Track card limits, spends and bill dates.</p>
          </div>
        </div>
        <button type="button" className="primary-button primary-btn" onClick={() => openForm(null)}>
          <Plus size={18} />
          Add Card
        </button>
      </div>

      <div className="money-safety">
        <ShieldCheck size={18} />
        <span>Only the last 4 digits are saved. Never save the full card number, CVV or expiry date.</span>
      </div>

      {notice && (
        <div className="money-notice" role="status">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} aria-label="Close message">
            <X size={16} />
          </button>
        </div>
      )}

      {alerts.map((r) => (
        <div key={r.card.id} className={`money-alert ${r.daysLeft <= 1 ? "money-alert-danger" : ""}`}>
          <Bell size={20} />
          <span>
            <strong>{cardLabel(r.card)}</strong> bill: <strong>{formatCurrency(r.usage.used)}</strong>. Pay by{" "}
            {shortDate(r.due)} ({dueText(r.daysLeft)}).
          </span>
          <button type="button" className="secondary-button" onClick={() => openPay(r)}>
            Bill paid
          </button>
        </div>
      ))}

      {cards.length > 0 && (
        <div className="stats-grid money-totals">
          <div className="stat-card">
            <div className="stat-icon"><Wallet size={22} /></div>
            <div><div className="stat-label">Total limit</div><div className="stat-value">{formatCurrency(totals.limit)}</div></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon"><CreditCard size={22} /></div>
            <div><div className="stat-label">Used</div><div className="stat-value">{formatCurrency(totals.used)}</div></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon"><ShieldCheck size={22} /></div>
            <div><div className="stat-label">Left to use</div><div className="stat-value">{formatCurrency(totals.left)}</div></div>
          </div>
        </div>
      )}

      {Capacitor.isNativePlatform() && cards.length > 0 && (
        <button type="button" className="secondary-button money-reminder-button" onClick={turnOnReminders}>
          <Bell size={16} /> Turn on bill reminders
        </button>
      )}

      {cardsLoading ? (
        <div className="page-loading" role="status">Loading your cards…</div>
      ) : cards.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><CreditCard size={26} /></div>
          <h3 className="empty-state-title">Add your first card</h3>
          <p className="empty-state-text">Add your credit cards to see limits, spends and bill reminders.</p>
          <button type="button" className="primary-button primary-btn" onClick={() => openForm(null)}>
            <Plus size={18} /> Add Card
          </button>
        </div>
      ) : (
        <div className="cc-grid">
          {rows.map(({ card, usage, due, daysLeft, recent }) => {
            const level = usageLevel(usage.percent);
            return (
              <section key={card.id} className="pm-card cc-panel">
                <CreditCardVisual card={card} />

                <div className="cc-usage">
                  <div className="cc-usage-row">
                    <span>Used {formatCurrency(usage.used)}</span>
                    <span>Limit {formatCurrency(usage.limit)}</span>
                  </div>
                  <div className="pm-progress" aria-label={`${Math.round(usage.percent)}% used`}>
                    <span className={`pm-level-${level}`} style={{ width: `${usage.percent}%` }} />
                  </div>
                  <div className={`cc-left pm-text-${level}`}>
                    {level === "over"
                      ? "Limit reached!"
                      : level === "warn"
                        ? `Only ${formatCurrency(usage.left)} left (${Math.round(usage.percent)}% used)`
                        : `${formatCurrency(usage.left)} left`}
                  </div>
                </div>

                {due && (
                  <div className="cc-bill">
                    <div>
                      <small>Next bill to pay</small>
                      <strong>{formatCurrency(usage.used)}</strong>
                    </div>
                    <div>
                      <small>Pay by</small>
                      <strong>{shortDate(due)}</strong>
                      <em className={daysLeft <= 3 ? "pm-text-warn" : ""}>{dueText(daysLeft)}</em>
                    </div>
                  </div>
                )}

                {recent.length > 0 && (
                  <ul className="cc-recent">
                    {recent.map((e) => (
                      <li key={e.id}>
                        <span>{e.name}</span>
                        <small>{formatDisplayDate(e.date)}</small>
                        <strong>{formatCurrency(e.amount)}</strong>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="cc-actions">
                  <button type="button" className="primary-button" onClick={() => openPay({ card, usage })} disabled={usage.used <= 0}>
                    Bill paid
                  </button>
                  <button type="button" className="secondary-button" onClick={() => openForm(card)} aria-label={`Edit ${cardLabel(card)}`}>
                    <Edit3 size={16} /> Edit
                  </button>
                  <button type="button" className="delete-button" onClick={() => removeCard(card)} aria-label={`Delete ${cardLabel(card)}`}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {form && (
        <MoneyModal title={form.id ? "Edit card" : "Add card"} onClose={() => setForm(null)} onSubmit={saveCard} error={error} submitLabel="Save card">

            <div className="money-preview">
              <CreditCardVisual card={{ ...form, last4: cleanLast4(form.last4) }} />
            </div>

            <div className="money-form-grid">
              <label className="money-field">
                <span>Card name</span>
                <input value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="Millennia" maxLength={40} />
              </label>
              <label className="money-field">
                <span>Bank</span>
                <input value={form.bank} onChange={(e) => update("bank", e.target.value)} placeholder="HDFC Bank" maxLength={40} />
              </label>
              <label className="money-field">
                <span>Network</span>
                <select value={form.network} onChange={(e) => update("network", e.target.value)}>
                  {CARD_NETWORKS.map((n) => <option key={n}>{n}</option>)}
                </select>
              </label>
              <label className="money-field">
                <span>Last 4 digits only</span>
                <input
                  value={form.last4}
                  onChange={(e) => update("last4", cleanLast4(e.target.value))}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={4}
                  placeholder="4821"
                />
              </label>
              <label className="money-field">
                <span>Credit limit (₹)</span>
                <input type="number" min="1" value={form.limit} onChange={(e) => update("limit", e.target.value)} placeholder="100000" />
              </label>
              <label className="money-field">
                <span>Bill date (day)</span>
                <input type="number" min="1" max="31" value={form.billDay} onChange={(e) => update("billDay", e.target.value)} placeholder="20" />
              </label>
              <label className="money-field">
                <span>Due date (day)</span>
                <input type="number" min="1" max="31" value={form.dueDay} onChange={(e) => update("dueDay", e.target.value)} placeholder="5" />
              </label>
              <label className="money-field money-check">
                <input type="checkbox" checked={form.reminders !== false} onChange={(e) => update("reminders", e.target.checked)} />
                <span>Bill reminders</span>
              </label>
            </div>

            <div className="money-field">
              <span>Card color</span>
              <div className="cc-colors">
                {CARD_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`cc-color ${form.color === c.id ? "is-active" : ""}`}
                    style={{ background: cardColor(c.id) }}
                    onClick={() => update("color", c.id)}
                    aria-label={c.label}
                    aria-pressed={form.color === c.id}
                  />
                ))}
              </div>
            </div>

            <p className="money-hint">
              Bill date = day your statement is made. Due date = last day to pay. Reminders come on the bill date,
              3 days before the due date, and on the due date ({ordinal(form.billDay)} → {ordinal(form.dueDay)}).
            </p>

        </MoneyModal>
      )}

      {payFor && (
        <MoneyModal small title={`Bill paid: ${cardLabel(payFor)}`} onClose={() => setPayFor(null)} onSubmit={savePayment} submitLabel="Save payment">
            <label className="money-field">
              <span>Amount paid (₹)</span>
              <input type="number" min="1" step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} autoFocus />
            </label>
            <p className="money-hint">This adds the amount back to the card's available limit in the app.</p>
        </MoneyModal>
      )}
    </div>
  );
}
