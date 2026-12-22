import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Area,
  AreaChart,
} from "recharts";
import { formatCurrency } from "../../utils/calculations";
import { inMonth, spendingByCategory, sumAmounts } from "../../services/moneyStore";

function MoneyTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="money-tooltip">
      {label !== undefined && <div>{label}</div>}
      <strong>{formatCurrency(payload[0].value)}</strong>
    </div>
  );
}

const axis = { stroke: "rgba(255,255,255,0.35)", fontSize: 12 };

// Pie by category, this month vs last month, and daily spending.
export default function SpendingCharts({ expenses, categories, monthKey }) {
  const [year, month] = monthKey.split("-").map(Number);
  const prevKey = `${month === 1 ? year - 1 : year}-${String(month === 1 ? 12 : month - 1).padStart(2, "0")}`;

  const thisMonth = expenses.filter((e) => inMonth(e, monthKey));
  const lastMonth = expenses.filter((e) => inMonth(e, prevKey));
  const pie = spendingByCategory(thisMonth, categories);

  const monthName = (key) =>
    new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, 1).toLocaleDateString("en-IN", { month: "short" });
  const compare = [
    { name: monthName(prevKey), amount: sumAmounts(lastMonth) },
    { name: monthName(monthKey), amount: sumAmounts(thisMonth) },
  ];

  const daysInMonth = new Date(year, month, 0).getDate();
  const daily = Array.from({ length: daysInMonth }, (_, i) => {
    const day = `${monthKey}-${String(i + 1).padStart(2, "0")}`;
    return { day: i + 1, amount: sumAmounts(thisMonth.filter((e) => e.date === day)) };
  });

  const change = compare[0].amount ? ((compare[1].amount - compare[0].amount) / compare[0].amount) * 100 : 0;

  return (
    <div className="money-charts">
      <section className="pm-card money-chart">
        <h3>Spending by category</h3>
        <p>{pie.length ? `${pie.length} categories this month` : "No spending this month yet"}</p>
        <div className="money-chart-box">
          <ResponsiveContainer>
            <PieChart>
              <Pie data={pie} dataKey="amount" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={2} stroke="none">
                {pie.map((row) => (
                  <Cell key={row.name} fill={row.color} />
                ))}
              </Pie>
              <Tooltip content={<MoneyTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="pm-card money-chart">
        <h3>This month vs last month</h3>
        <p>
          {compare[0].amount
            ? `${change >= 0 ? "Up" : "Down"} ${Math.abs(Math.round(change))}% from last month`
            : "No data for last month"}
        </p>
        <div className="money-chart-box">
          <ResponsiveContainer>
            <BarChart data={compare}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="name" {...axis} tickLine={false} axisLine={false} />
              <YAxis {...axis} tickLine={false} axisLine={false} width={56} tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
              <Tooltip content={<MoneyTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
              <Bar dataKey="amount" radius={[10, 10, 0, 0]}>
                <Cell fill="rgba(255,255,255,0.25)" />
                <Cell fill="var(--pm-accent)" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="pm-card money-chart">
        <h3>Daily spending</h3>
        <p>How much you spent each day this month</p>
        <div className="money-chart-box">
          <ResponsiveContainer>
            <AreaChart data={daily}>
              <defs>
                <linearGradient id="pmDaily" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--pm-accent)" stopOpacity={0.5} />
                  <stop offset="100%" stopColor="var(--pm-accent)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="day" {...axis} tickLine={false} axisLine={false} interval={4} />
              <YAxis {...axis} tickLine={false} axisLine={false} width={56} tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
              <Tooltip content={<MoneyTooltip />} labelFormatter={(d) => `Day ${d}`} />
              <Area type="monotone" dataKey="amount" stroke="var(--pm-accent)" strokeWidth={2} fill="url(#pmDaily)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
