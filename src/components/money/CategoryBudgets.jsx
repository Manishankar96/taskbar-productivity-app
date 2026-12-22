import { useMemo, useState } from "react";
import { Target } from "lucide-react";
import { formatCurrency } from "../../utils/calculations";
import {
  MONEY_COLLECTIONS,
  inMonth,
  mergeCategories,
  saveMoneyItem,
  sumAmounts,
  useMoneyCollection,
  usageLevel,
} from "../../services/moneyStore";

// Budget for each category, with yellow (80%) and red (100%) warnings.
export default function CategoryBudgets({ monthKey }) {
  const [expenses] = useMoneyCollection(MONEY_COLLECTIONS.expenses);
  const [budgetDocs] = useMoneyCollection(MONEY_COLLECTIONS.categoryBudgets);
  const [customCats] = useMoneyCollection(MONEY_COLLECTIONS.categories);
  const [drafts, setDrafts] = useState({});

  const categories = useMemo(() => mergeCategories(customCats).filter((c) => c.name !== "Investment"), [customCats]);
  const limits = useMemo(() => Object.fromEntries(budgetDocs.map((b) => [b.category, Number(b.limit) || 0])), [budgetDocs]);
  const monthExpenses = useMemo(() => expenses.filter((e) => inMonth(e, monthKey)), [expenses, monthKey]);

  async function saveLimit(category) {
    if (!(category in drafts)) return;
    const value = Math.max(0, Number(drafts[category]) || 0);
    await saveMoneyItem(MONEY_COLLECTIONS.categoryBudgets, {
      id: category.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      category,
      limit: value,
    });
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[category];
      return next;
    });
  }

  return (
    <section className="pm-card cat-budgets">
      <div className="section-header">
        <div>
          <h2 className="section-title">
            <Target size={18} style={{ verticalAlign: "-3px", marginRight: 8 }} />
            Budget for each category
          </h2>
          <p className="section-description">Set a monthly limit. Yellow at 80%, red when crossed. Leave empty for no limit.</p>
        </div>
      </div>

      {categories.map((cat) => {
        const spent = sumAmounts(monthExpenses.filter((e) => (e.category || "Other") === cat.name));
        const limit = limits[cat.name] || 0;
        const percent = limit ? Math.min(100, (spent / limit) * 100) : 0;
        const level = limit ? usageLevel((spent / limit) * 100) : "ok";
        return (
          <div key={cat.name} className="cat-budget-row" style={{ "--cat-color": cat.color }}>
            <span className="cat-emoji" aria-hidden="true">{cat.emoji}</span>
            <div className="cat-info">
              <div className="cat-name">
                <span>{cat.name}</span>
                <small className={limit ? `pm-text-${level}` : ""}>
                  {formatCurrency(spent)}
                  {limit ? ` / ${formatCurrency(limit)}` : ""}
                  {level === "over" ? " · crossed!" : level === "warn" ? " · careful" : ""}
                </small>
              </div>
              <div className="pm-progress">
                <span className={`pm-level-${level}`} style={{ width: `${limit ? percent : 0}%` }} />
              </div>
            </div>
            <input
              type="number"
              min="0"
              inputMode="numeric"
              aria-label={`${cat.name} monthly limit`}
              placeholder="Limit ₹"
              value={cat.name in drafts ? drafts[cat.name] : limit || ""}
              onChange={(e) => setDrafts((prev) => ({ ...prev, [cat.name]: e.target.value }))}
              onBlur={() => saveLimit(cat.name)}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            />
          </div>
        );
      })}
    </section>
  );
}
