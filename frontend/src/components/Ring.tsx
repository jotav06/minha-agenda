/** Anel de progresso (0–100%). */
export function Ring({
  value,
  label,
  className = ''
}: {
  value: number;
  label: string;
  className?: string;
}) {
  const r = 30;
  const length = 2 * Math.PI * r;
  return (
    <svg className={`ring ${className}`} viewBox="0 0 72 72" role="img" aria-label={label}>
      <circle className="ring-track" cx="36" cy="36" r={r} />
      <circle
        className={`ring-value${value >= 100 ? ' complete' : ''}`}
        cx="36"
        cy="36"
        r={r}
        strokeDasharray={length}
        strokeDashoffset={length * (1 - Math.min(100, value) / 100)}
      />
      <text x="36" y="41" textAnchor="middle">
        {value}%
      </text>
    </svg>
  );
}
