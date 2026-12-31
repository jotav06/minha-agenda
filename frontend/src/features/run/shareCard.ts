import type { AreaColor, RunRecord } from '../../db/types';
import { formatDate } from '../../lib/dates';
import { decodePolyline, formatDuration, formatKm, formatPace, paceOf, type LatLng } from './geo';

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

// ——— Mapa e trajeto (projeção Web Mercator, a mesma dos blocos do OpenStreetMap) ———

const TILE = 256;
const TILE_URL = 'https://tile.openstreetmap.org';
/** Área do mapa no topo da imagem e a caixa onde o trajeto precisa caber. */
const MAP_H = 900;
const ROUTE_BOX = { x: 110, y: 200, width: W - 220, height: 560 };

const worldX = (lng: number, z: number) => ((lng + 180) / 360) * 2 ** z * TILE;
function worldY(lat: number, z: number) {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z * TILE;
}

interface Projection {
  z: number;
  /** Canto superior esquerdo da imagem, em pixels do mundo nesse zoom. */
  left: number;
  top: number;
}

/** Maior zoom em que o trajeto inteiro cabe na caixa, centralizado nela. */
export function fitProjection(points: readonly LatLng[]): Projection | null {
  if (points.length < 2) return null;
  for (let z = 17; z >= 2; z--) {
    const xs = points.map(p => worldX(p[1], z));
    const ys = points.map(p => worldY(p[0], z));
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    if (maxX - minX <= ROUTE_BOX.width && maxY - minY <= ROUTE_BOX.height) {
      return {
        z,
        left: (minX + maxX) / 2 - (ROUTE_BOX.x + ROUTE_BOX.width / 2),
        top: (minY + maxY) / 2 - (ROUTE_BOX.y + ROUTE_BOX.height / 2)
      };
    }
  }
  return null;
}

const project = (p: LatLng, { z, left, top }: Projection): [number, number] => [
  worldX(p[1], z) - left,
  worldY(p[0], z) - top
];

function loadTile(z: number, x: number, y: number): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 6000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = `${TILE_URL}/${String(z)}/${String(x)}/${String(y)}.png`;
  });
}

/**
 * Desenha o mapa de fundo, escurecido no tom do app. Sem internet (ou se o servidor
 * não responder), devolve `false` e a imagem sai só com o trajeto.
 */
async function drawMap(ctx: CanvasRenderingContext2D, proj: Projection): Promise<boolean> {
  const n = 2 ** proj.z;
  const x0 = Math.floor(proj.left / TILE);
  const x1 = Math.floor((proj.left + W) / TILE);
  const y0 = Math.max(0, Math.floor(proj.top / TILE));
  const y1 = Math.min(n - 1, Math.floor((proj.top + MAP_H) / TILE));
  const jobs: Promise<void>[] = [];
  const layer = document.createElement('canvas');
  layer.width = W;
  layer.height = MAP_H;
  const lctx = layer.getContext('2d');
  if (!lctx) return false;
  let loaded = 0;
  for (let tx = x0; tx <= x1; tx++)
    for (let ty = y0; ty <= y1; ty++)
      jobs.push(
        loadTile(proj.z, ((tx % n) + n) % n, ty).then(img => {
          if (!img) return;
          lctx.drawImage(img, tx * TILE - proj.left, ty * TILE - proj.top);
          loaded++;
        })
      );
  await Promise.all(jobs);
  if (loaded === 0) return false;
  try {
    // Mapa claro → grafite: inverte a luminância e comprime num intervalo escuro.
    const data = lctx.getImageData(0, 0, W, MAP_H);
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const lum = 0.299 * (px[i] ?? 0) + 0.587 * (px[i + 1] ?? 0) + 0.114 * (px[i + 2] ?? 0);
      const v = 16 + (255 - lum) * 0.24;
      px[i] = v;
      px[i + 1] = v + 2;
      px[i + 2] = v + 6;
    }
    lctx.putImageData(data, 0, 0);
  } catch {
    return false; // navegador sem permissão para ler os blocos: segue sem mapa
  }
  ctx.drawImage(layer, 0, 0);
  // Esmaece as bordas do mapa no fundo da imagem.
  const top = ctx.createLinearGradient(0, 0, 0, 240);
  top.addColorStop(0, `${BG}f2`);
  top.addColorStop(1, `${BG}00`);
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 240);
  const bottom = ctx.createLinearGradient(0, MAP_H - 260, 0, MAP_H);
  bottom.addColorStop(0, `${BG}00`);
  bottom.addColorStop(1, BG);
  ctx.fillStyle = bottom;
  ctx.fillRect(0, MAP_H - 260, W, 260);
  ctx.fillStyle = MUTED;
  ctx.font = `600 20px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('© colaboradores do OpenStreetMap', W - 72, 880);
  ctx.textAlign = 'left';
  return true;
}

function drawRoute(
  ctx: CanvasRenderingContext2D,
  pts: readonly LatLng[],
  proj: Projection,
  color: string
) {
  if (pts.length < 2) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const [x, y] = project(p, proj);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.shadowColor = color;
  ctx.shadowBlur = 30;
  ctx.strokeStyle = color;
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.shadowBlur = 0;
  const [sx, sy] = project(pts[0] as LatLng, proj);
  const [ex, ey] = project(pts[pts.length - 1] as LatLng, proj);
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

/** `withMap: false` gera a imagem só com o trajeto (sem pedir nada à internet). */
export async function renderRunCard(
  run: RunRecord,
  color = LIME,
  { withMap = true }: { withMap?: boolean } = {}
): Promise<Blob> {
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

  const points = decodePolyline(run.route);
  const proj = fitProjection(points);
  if (proj && withMap) await drawMap(ctx, proj);
  if (proj) drawRoute(ctx, points, proj, color);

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
