import type { AreaColor, RunRecord } from '../../db/types';
import { formatDate } from '../../lib/dates';
import { decodePolyline, formatDuration, formatKm, formatPace, paceOf } from './geo';

/**
 * Imagem da corrida para compartilhar (1080 × 1350, formato de post): trajeto desenhado,
 * distância, ritmo, tempo e calorias. Feita no aparelho, sem mapa de terceiros na imagem.
 */
const W = 1080;
const H = 1350;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const BG = '#0c0d10';
const INK = '#f3f5ef';
const MUTED = '#a1a8b3';
const LIME = '#c6f135';

/** Tons das cores das áreas no tema escuro, o fundo da imagem. */
export const CARD_COLORS: Record<AreaColor, string> = {
  lime: LIME,
  orange: '#ff8a3d',
  sky: '#4cc3ff',
  violet: '#a98bff',
  pink: '#ff6fae',
  teal: '#3ee0c0',
  amber: '#ffc53d',
  coral: '#ff6b6b'
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** A marca do Ippo: quadrado limão com os dois "p". */
function drawLogo(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const k = size / 96;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.fillStyle = LIME;
  roundRect(ctx, 0, 0, 96, 96, 22);
  ctx.fill();
  ctx.translate(-2, -7);
  ctx.strokeStyle = BG;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  const p = (sx: number, sy: number, alpha: number) => {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, sy + 36);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx + 11, sy + 11, 11, 0, Math.PI * 2);
    ctx.stroke();
  };
  p(24, 44, 0.55);
  p(54, 30, 1);
  ctx.restore();
}

function drawRoute(ctx: CanvasRenderingContext2D, route: string, color: string, box: DOMRectInit) {
  const pts = decodePolyline(route);
  const { x = 0, y = 0, width = 0, height = 0 } = box;
  if (pts.length < 2) return;
  const k = Math.cos(((pts[0]?.[0] ?? 0) * Math.PI) / 180);
  const xs = pts.map(p => p[1] * k);
  const ys = pts.map(p => -p[0]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(...xs) - minX || 1e-9;
  const spanY = Math.max(...ys) - minY || 1e-9;
  const scale = Math.min(width / spanX, height / spanY);
  const ox = x + (width - spanX * scale) / 2;
  const oy = y + (height - spanY * scale) / 2;
  const at = (i: number): [number, number] => [
    ox + ((xs[i] ?? 0) - minX) * scale,
    oy + ((ys[i] ?? 0) - minY) * scale
  ];

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach((_, i) => {
    const [px, py] = at(i);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.shadowColor = color;
  ctx.shadowBlur = 36;
  ctx.strokeStyle = color;
  ctx.lineWidth = 14;
  ctx.stroke();
  ctx.shadowBlur = 0;
  const [sx, sy] = at(0);
  const [ex, ey] = at(pts.length - 1);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx, sy, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.strokeStyle = BG;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(ex, ey, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export async function renderRunCard(run: RunRecord, color = LIME): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas indisponível');

  // Fundo grafite com um brilho suave da cor da área.
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.5, 520, 40, W * 0.5, 520, 620);
  glow.addColorStop(0, `${color}33`);
  glow.addColorStop(1, `${color}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Cabeçalho: marca e data.
  drawLogo(ctx, 72, 72, 76);
  ctx.fillStyle = INK;
  ctx.font = `800 40px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('Ippo', 166, 110);
  ctx.textAlign = 'right';
  ctx.fillStyle = MUTED;
  ctx.font = `700 30px ${FONT}`;
  const kind = run.kind === 'run' ? 'CORRIDA' : 'CAMINHADA';
  ctx.fillText(`${kind} · ${formatDate(run.date).toUpperCase()}`, W - 72, 110);
  ctx.textAlign = 'left';

  drawRoute(ctx, run.route, color, { x: 120, y: 210, width: W - 240, height: 600 });

  // Distância em destaque.
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK;
  ctx.font = `900 190px ${FONT}`;
  const km = formatKm(run.distance);
  ctx.fillText(km, 72, 1040);
  const kmWidth = ctx.measureText(km).width;
  ctx.fillStyle = color;
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText('km', 72 + kmWidth + 20, 1040);

  // Três números: ritmo, tempo e calorias.
  const stats: [string, string][] = [
    ['RITMO', `${formatPace(paceOf(run.distance, run.duration))} /km`],
    ['TEMPO', formatDuration(run.duration)],
    ['CALORIAS', `${String(run.calories)} kcal`]
  ];
  const colW = (W - 144) / 3;
  stats.forEach(([label, value], i) => {
    const x = 72 + i * colW;
    ctx.fillStyle = MUTED;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(label, x, 1130);
    ctx.fillStyle = INK;
    ctx.font = `800 50px ${FONT}`;
    ctx.fillText(value, x, 1192);
  });

  ctx.fillStyle = '#2a2e36';
  ctx.fillRect(72, 1248, W - 144, 2);
  ctx.fillStyle = MUTED;
  ctx.font = `600 26px ${FONT}`;
  ctx.fillText('Um passo de cada vez.', 72, 1298);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      b => (b ? resolve(b) : reject(new Error('Falha ao gerar a imagem'))),
      'image/png'
    );
  });
}

export const runFileName = (run: RunRecord) =>
  `ippo-${run.kind === 'run' ? 'corrida' : 'caminhada'}-${run.date}.png`;

/** O aparelho consegue compartilhar arquivos (celular): abre a folha de compartilhar. */
export function canShareFiles(): boolean {
  if (typeof navigator === 'undefined' || !('canShare' in navigator)) return false;
  const probe = new File([new Uint8Array(1)], 'a.png', { type: 'image/png' });
  return navigator.canShare({ files: [probe] });
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareBlob(blob: Blob, name: string, text: string) {
  const file = new File([blob], name, { type: 'image/png' });
  await navigator.share({ files: [file], text });
}
