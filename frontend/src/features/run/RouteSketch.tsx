import type { LatLng } from './geo';

/**
 * Desenho do trajeto sem mapa, para a lista de corridas: leve e funciona offline.
 * Projeção simples (longitude encolhida pelo cosseno da latitude), boa para poucos km.
 */
export function RouteSketch({
  points,
  width = 120,
  height = 80
}: {
  points: readonly LatLng[];
  width?: number;
  height?: number;
}) {
  if (points.length < 2) {
    return (
      <svg
        className="route-sketch"
        viewBox={`0 0 ${String(width)} ${String(height)}`}
        aria-hidden="true"
      >
        <circle cx={width / 2} cy={height / 2} r="4" className="route-sketch-start" />
      </svg>
    );
  }
  const k = Math.cos(((points[0]?.[0] ?? 0) * Math.PI) / 180);
  const xs = points.map(p => p[1] * k);
  const ys = points.map(p => -p[0]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(...xs) - minX || 1e-9;
  const spanY = Math.max(...ys) - minY || 1e-9;
  const pad = 8;
  const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);
  const offX = (width - spanX * scale) / 2;
  const offY = (height - spanY * scale) / 2;
  const at = (i: number) =>
    [offX + ((xs[i] ?? 0) - minX) * scale, offY + ((ys[i] ?? 0) - minY) * scale] as const;
  const d = points
    .map((_, i) =>
      at(i)
        .map(n => n.toFixed(1))
        .join(',')
    )
    .join(' ');
  const [sx, sy] = at(0);
  const [ex, ey] = at(points.length - 1);
  return (
    <svg
      className="route-sketch"
      viewBox={`0 0 ${String(width)} ${String(height)}`}
      aria-hidden="true"
    >
      <polyline points={d} className="route-sketch-line" />
      <circle cx={sx} cy={sy} r="3.5" className="route-sketch-start" />
      <circle cx={ex} cy={ey} r="4" className="route-sketch-end" />
    </svg>
  );
}
