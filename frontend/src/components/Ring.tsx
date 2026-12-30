import type { CSSProperties } from 'react';

/** Anel de progresso (0–100%). */
export function Ring({
  value,
  label,
  className = '',
  color
}: {
  value: number;
  label: string;
  className?: string;
  /** Cor do arco (ex.: a cor da área); sem ela, a cor principal do tema. */
  color?: string;
}) {
  const r = 30;
  const length = 2 * Math.PI * r;
  return (
    <svg
      className={`ring ${className}`}
      viewBox="0 0 72 72"
      role="img"
      aria-label={label}
      style={color ? ({ '--ring-color': color } as CSSProperties) : undefined}
    >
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
