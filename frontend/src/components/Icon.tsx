import type { ReactNode } from 'react';

/**
 * Ícones em SVG, desenhados para este app (traço de 2px numa grade de 24×24).
 * No lugar de símbolos de texto, que cada sistema desenha com uma fonte diferente,
 * ficam iguais em qualquer aparelho e funcionam offline sem baixar nada.
 */
const PATHS = {
  home: <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />,
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  dumbbell: <path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11" />,
  book: (
    <path d="M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5V20" />
  ),
  trending: <path d="m3.5 16.5 5.5-5.5 4 4 7.5-7.5M15 7.5h5.5V13" />,
  grid: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="6" rx="7" ry="2.75" />
      <path d="M5 6v12c0 1.5 3.1 2.75 7 2.75S19 19.5 19 18V6M5 12c0 1.5 3.1 2.75 7 2.75S19 13.5 19 12" />
    </>
  ),
  bolt: <path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" />,
  sparkle: <path d="m12 3.5 1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z" />,
  cloudCheck: (
    <path d="M7 18.5a4 4 0 0 1-.7-7.95A6 6 0 0 1 17.8 9.6 4.5 4.5 0 0 1 17 18.5zM9.5 13.5l2 2 3.5-3.5" />
  ),
  cloudOff: (
    <path d="M7 18.5a4 4 0 0 1-.7-7.95A6 6 0 0 1 17.8 9.6 4.5 4.5 0 0 1 17 18.5zM4 4l16 16" />
  ),
  cloudAlert: (
    <path d="M7 18.5a4 4 0 0 1-.7-7.95A6 6 0 0 1 17.8 9.6 4.5 4.5 0 0 1 17 18.5zM12 10v3.5M12 16h.01" />
  ),
  sync: (
    <path d="M19.5 12a7.5 7.5 0 0 1-13.1 5M4.5 12a7.5 7.5 0 0 1 13.1-5M17.5 3.5V7H14M6.5 20.5V17H10" />
  ),
  inbox: (
    <path d="M4 13.5 6.5 5h11l2.5 8.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 13.5h4.5l1.5 2h4l1.5-2H20" />
  ),
  download: <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r=".75" />
    </>
  ),
  more: <path d="M5.5 12h.01M12 12h.01M18.5 12h.01" />,
  scale: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8.5 9.5a5 5 0 0 1 7 0L12 12" />
    </>
  ),
  pin: (
    <path d="M12 20.5s-6-5.3-6-10.5a6 6 0 0 1 12 0c0 5.2-6 10.5-6 10.5zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" />
  ),
  cards: (
    <>
      <rect x="3.5" y="7" width="13" height="13" rx="2" />
      <path d="M7.5 4h11a2 2 0 0 1 2 2v11" />
    </>
  ),
  car: (
    <path d="M5 16.5V12l1.8-4.6A2 2 0 0 1 8.7 6h6.6a2 2 0 0 1 1.9 1.4L19 12v4.5M5 16.5h14M5 16.5V19M19 16.5V19M5 12h14M8 14.25h.01M16 14.25h.01" />
  ),
  chevron: <path d="m9.5 6 6 6-6 6" />,
  trash: <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5" />,
  flame: (
    <path d="M12 21c-3.6 0-6-2.4-6-5.6 0-3.3 2.4-5 3.4-8.4.4 1.6 1.3 2.6 2.4 3.2C12.4 7.4 13.8 5 13.5 3c3 2.4 4.5 6.4 4.5 10.4C18 18.6 15.6 21 12 21z" />
  ),
  play: <path d="M8 5.5v13l10.5-6.5z" />,
  skip: <path d="M6 5.5v13l9-6.5zM18 5.5v13" />,
  heart: (
    <path d="M12 19.5s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 6.9a4.3 4.3 0 0 1 7.5 2.6c0 5.6-7.5 10-7.5 10z" />
  ),
  music: (
    <>
      <path d="M9 17.5V5.5l10-2v12" />
      <circle cx="6.5" cy="17.5" r="2.5" />
      <circle cx="16.5" cy="15.5" r="2.5" />
    </>
  ),
  code: <path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5M13.5 4.5l-3 15" />,
  leaf: <path d="M5 19c0-8 5-13.5 14.5-14-.5 9.5-6 14.5-14 14.5zM5 19l7-7" />,
  bell: <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" />,
  run: (
    <>
      <circle cx="14.5" cy="4.5" r="1.8" />
      <path d="m8 20.5 3-5.5 3 2.5V21M6 11l3.5-3.5 4 1 2.5 3.5h3M13.5 8.5 11 15" />
    </>
  ),
  walk: (
    <>
      <circle cx="13" cy="4.5" r="1.8" />
      <path d="m9.5 21 2.5-6 2.5 2v4M12 15l1-7-3.5 2-1 3.5M13 8l2 3.5 2.5 1" />
    </>
  ),
  pause: <path d="M8.5 5.5v13M15.5 5.5v13" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="2.5" />,
  route: (
    <>
      <circle cx="6" cy="18" r="2" />
      <circle cx="18" cy="6" r="2" />
      <path d="M8 18h7.5a3 3 0 0 0 0-6h-7a3 3 0 0 1 0-6H16" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.2-1-1.6-1-2.6 0-.9.7-1.6 1.7-1.6h2.2a3.8 3.8 0 0 0 3.8-3.8c0-4-3.8-7.3-8.5-7.3z" />
      <circle cx="8" cy="11" r="1" />
      <circle cx="11" cy="7.5" r="1" />
      <circle cx="15.5" cy="8" r="1" />
    </>
  )
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  size = 20,
  className
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
