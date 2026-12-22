import { formatCurrency } from "../../utils/calculations";
import { spendingByCategory, usageLevel } from "../../services/moneyStore";

// Ranked list: where your money goes, biggest first.
// Shows a budget warning next to a category when a limit is set.
export default function CategoryBreakdown({ expenses, categories, budgets = {}, title = "Where your money goes" }) {
  const rows = spendingByCategory(expenses, categories);

  if (!rows.length) {
    return (
      <section className="pm-card cat-breakdown">
        <h2 className="section-title">{title}</h2>
        <p className="section-description">Add expenses to see which category takes the most money.</p>
      </section>
    );
  }

  const top = rows[0];

  return (
    <section className="pm-card cat-breakdown">
      <h2 className="section-title">{title}</h2>

      <div className="cat-top" style={{ "--cat-color": top.color }}>
        <span className="cat-top-emoji" aria-hidden="true">{top.emoji}</span>
        <div>
          <small>Most money goes to</small>
          <strong>
            {top.name}: {formatCurrency(top.amount)} ({Math.round(top.percent)}%)
          </strong>
        </div>
      </div>

      <ol className="cat-list">
        {rows.map((row, index) => {
          const limit = Number(budgets[row.name]) || 0;
          const used = limit ? (row.amount / limit) * 100 : 0;
          const level = limit ? usageLevel(used) : null;
          return (
            <li key={row.name} className="cat-row" style={{ "--cat-color": row.color }}>
              <span className="cat-rank">{index + 1}</span>
              <span className="cat-emoji" aria-hidden="true">{row.emoji}</span>
              <div className="cat-info">
                <div className="cat-name">
                  <span>{row.name}</span>
                  <small>{Math.round(row.percent)}%</small>
                </div>
                <div className="cat-bar">
                  <span style={{ width: `${Math.max(3, row.percent)}%` }} />
                </div>
              </div>
              <div className="cat-amount">
                {formatCurrency(row.amount)}
                {level && (
                  <small className={`pm-text-${level}`}>
                    {level === "over" ? "Budget crossed!" : level === "warn" ? `${Math.round(used)}% of budget` : `of ${formatCurrency(limit)}`}
                  </small>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
