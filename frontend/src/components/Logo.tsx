/**
 * Marca do Ippo (一歩, "um passo" em japonês): dois "p", o segundo um degrau acima.
 * O primeiro, mais suave, é o passo já dado; o segundo, o próximo.
 * Mesmo desenho de `docs/marca/ippo-icone.svg` e dos ícones do app.
 */
export function Logo({ size = 38 }: { size?: number }) {
  return (
    <svg
      className="logo"
      width={size}
      height={size}
      viewBox="0 0 96 96"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="96" height="96" rx="22" fill="var(--accent)" />
      <g
        transform="translate(-2 -7)"
        fill="none"
        stroke="var(--accent-ink)"
        strokeWidth={9}
        strokeLinecap="round"
      >
        <g opacity={0.55}>
          <path d="M24 44V80" />
          <circle cx="35" cy="55" r="11" />
        </g>
        <path d="M54 30V66" />
        <circle cx="65" cy="41" r="11" />
      </g>
    </svg>
  );
}
