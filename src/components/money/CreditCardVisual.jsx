import { cardColor, ordinal } from "../../services/moneyStore";

function NetworkLogo({ network }) {
  if (network === "Mastercard") {
    return (
      <span className="cc-network cc-mastercard" aria-label="Mastercard">
        <i />
        <i />
      </span>
    );
  }
  return (
    <span className={`cc-network cc-${String(network || "").toLowerCase()}`}>
      {network === "RuPay" ? (
        <>
          Ru<b>Pay</b>
        </>
      ) : (
        network || "Card"
      )}
    </span>
  );
}

// Looks like a real credit card. Shows only the last 4 digits.
export default function CreditCardVisual({ card, compact = false }) {
  return (
    <div
      className={`cc-visual ${compact ? "cc-compact" : ""}`}
      style={{ background: cardColor(card.color) }}
      role="img"
      aria-label={`${card.bank || ""} ${card.name || "card"} ending ${card.last4 || "----"}`}
    >
      <div className="cc-shine" aria-hidden="true" />
      <div className="cc-top">
        <div>
          <div className="cc-bank">{card.bank || "Bank"}</div>
          <div className="cc-name">{card.name || "Credit Card"}</div>
        </div>
        <svg className="cc-contactless" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8.5 7.5a6.5 6.5 0 0 1 0 9M12 5a10 10 0 0 1 0 14M5 10a3 3 0 0 1 0 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </div>

      <div className="cc-chip" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <div className="cc-number">
        <span>••••</span>
        <span>••••</span>
        <span>••••</span>
        <span>{card.last4 || "----"}</span>
      </div>

      <div className="cc-bottom">
        <div className="cc-dates">
          <div>
            <small>BILL DATE</small>
            <strong>{ordinal(card.billDay)}</strong>
          </div>
          <div>
            <small>DUE DATE</small>
            <strong>{ordinal(card.dueDay)}</strong>
          </div>
        </div>
        <NetworkLogo network={card.network} />
      </div>
    </div>
  );
}
