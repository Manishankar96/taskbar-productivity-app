// Small shared pieces used by the Career pages.
// `prefix` keeps each page's own CSS class names (e.g. "applications").

export function FormField({ prefix, label, children }) {
  return (
    <label className={`${prefix}-form-field`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export function StatCard({ prefix, label, value }) {
  return (
    <div className={`${prefix}-stat-card`}>
      <div className={`${prefix}-stat-label`}>{label}</div>
      <strong className={`${prefix}-stat-value`}>{value}</strong>
    </div>
  );
}
