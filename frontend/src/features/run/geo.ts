/**
 * Cálculos da corrida, sem depender do navegador: distância entre coordenadas,
 * filtro do ruído do GPS, ritmo, parciais por km, calorias e o trajeto compactado.
 */

export type LatLng = [lat: number, lng: number];

/** Uma leitura aceita do GPS. `a` é o tempo em movimento (ms) no momento da leitura. */
export interface TrackPoint {
  lat: number;
  lng: number;
  /** Horário da leitura (ms desde 1970). */
  t: number;
  a: number;
  alt?: number;
}

/** Leitura crua do GPS, no formato que o tracker usa. */
export interface Fix {
  lat: number;
  lng: number;
  t: number;
  accuracy: number;
  alt?: number | null;
}

export type RunKind = 'run' | 'walk';

/** Estado de uma corrida em andamento. Serializável: é salvo no aparelho a cada leitura. */
export interface Track {
  kind: RunKind;
  startedAt: number;
  points: TrackPoint[];
  /** Metros contados (só entre leituras aceitas e fora das pausas). */
  distance: number;
  /** Tempo em movimento acumulado até a última pausa (ms). */
  activeMs: number;
  /** Quando a contagem foi retomada pela última vez; `null` quando pausada. */
  resumedAt: number | null;
  /** A próxima leitura começa um trecho novo (depois de uma pausa). */
  gap: boolean;
  elevationGain: number;
  /** Altitude de referência para medir a subida, com histerese. */
  altBase?: number;
}

const EARTH = 6_371_000;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Distância em metros entre duas coordenadas (fórmula de haversine). */
export function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Leituras com erro maior que isto (metros) são ignoradas. */
export const MAX_ACCURACY = 35;
/** Velocidades acima disto (m/s, ~43 km/h) são saltos do GPS, não movimento. */
const MAX_SPEED = 12;
/** Deslocamentos menores que isto são tremidas do GPS parado. */
const MIN_STEP = 4;
/** Variação mínima de altitude para contar subida (o GPS oscila alguns metros). */
const ALT_STEP = 3;

export function startTrack(kind: RunKind, now: number): Track {
  return {
    kind,
    startedAt: now,
    points: [],
    distance: 0,
    activeMs: 0,
    resumedAt: now,
    gap: true,
    elevationGain: 0
  };
}

export const isPaused = (track: Track) => track.resumedAt === null;

/** Tempo em movimento até `now`, em ms. */
export const movingMs = (track: Track, now: number) =>
  track.activeMs + (track.resumedAt === null ? 0 : Math.max(0, now - track.resumedAt));

export function pauseTrack(track: Track, now: number): Track {
  if (track.resumedAt === null) return track;
  return { ...track, activeMs: movingMs(track, now), resumedAt: null };
}

export function resumeTrack(track: Track, now: number): Track {
  if (track.resumedAt !== null) return track;
  return { ...track, resumedAt: now, gap: true };
}

/**
 * Soma uma leitura do GPS. Descarta leituras imprecisas, saltos impossíveis e a tremida
 * de quem está parado; depois de uma pausa, começa um trecho sem somar a distância.
 */
export function addFix(track: Track, fix: Fix): Track {
  if (track.resumedAt === null || fix.accuracy > MAX_ACCURACY) return track;
  const point: TrackPoint = { lat: fix.lat, lng: fix.lng, t: fix.t, a: movingMs(track, fix.t) };
  if (typeof fix.alt === 'number' && Number.isFinite(fix.alt)) point.alt = fix.alt;

  const last = track.points.at(-1);
  if (!last || track.gap) {
    return {
      ...track,
      points: [...track.points, point],
      gap: false,
      altBase: point.alt ?? track.altBase
    };
  }
  const step = haversine(last, point);
  const seconds = (fix.t - last.t) / 1000;
  if (seconds <= 0 || step < MIN_STEP || step / seconds > MAX_SPEED) return track;

  let { elevationGain, altBase } = track;
  if (point.alt !== undefined) {
    if (altBase === undefined) altBase = point.alt;
    else if (point.alt - altBase >= ALT_STEP) {
      elevationGain += point.alt - altBase;
      altBase = point.alt;
    } else if (altBase - point.alt >= ALT_STEP) altBase = point.alt;
  }
  return {
    ...track,
    points: [...track.points, point],
    distance: track.distance + step,
    elevationGain,
    altBase
  };
}

/** Ritmo em segundos por km, ou `null` sem distância suficiente para ser confiável. */
export function paceOf(meters: number, seconds: number): number | null {
  if (meters < 20 || seconds <= 0) return null;
  return seconds / (meters / 1000);
}

/** Ritmo dos últimos `windowMs` em movimento: o "agora" do relógio de corrida. */
export function currentPace(track: Track, windowMs = 30_000): number | null {
  const pts = track.points;
  const last = pts.at(-1);
  if (!last) return null;
  let meters = 0;
  let first = last;
  for (let i = pts.length - 1; i > 0; i--) {
    const b = pts[i];
    const a = pts[i - 1];
    if (!a || !b || last.a - a.a > windowMs) break;
    meters += haversine(a, b);
    first = a;
  }
  return paceOf(meters, (last.a - first.a) / 1000);
}

/** Segundos de cada quilômetro completo, interpolando o ponto exato da marca. */
export function splitsOf(points: readonly TrackPoint[]): number[] {
  const splits: number[] = [];
  let total = 0;
  let mark = 1000;
  let lastMarkA = points[0]?.a ?? 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) continue;
    const step = haversine(a, b);
    while (step > 0 && total + step >= mark) {
      const at = a.a + ((mark - total) / step) * (b.a - a.a);
      splits.push(Math.round((at - lastMarkA) / 1000));
      lastMarkA = at;
      mark += 1000;
    }
    total += step;
  }
  return splits;
}

/**
 * Calorias estimadas: correr gasta perto de 1 kcal por kg a cada km; caminhar, cerca de 0,7.
 * É uma estimativa (varia com ritmo, terreno e pessoa), como a de qualquer app sem sensor.
 */
export function caloriesFor(kind: RunKind, meters: number, weightKg: number): number {
  const perKgKm = kind === 'run' ? 1 : 0.7;
  return Math.round(perKgKm * weightKg * (meters / 1000));
}

export const DEFAULT_WEIGHT = 70;

// ——— Trajeto compacto ———

/** Codifica coordenadas no formato "encoded polyline" (o mesmo de Google e Strava). */
export function encodePolyline(points: readonly LatLng[], precision = 5): string {
  const factor = 10 ** precision;
  let out = '';
  let prevLat = 0;
  let prevLng = 0;
  const encode = (value: number) => {
    let v = value < 0 ? ~(value << 1) : value << 1;
    while (v >= 0x20) {
      out += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
      v >>= 5;
    }
    out += String.fromCharCode(v + 63);
  };
  for (const [lat, lng] of points) {
    const la = Math.round(lat * factor);
    const ln = Math.round(lng * factor);
    encode(la - prevLat);
    encode(ln - prevLng);
    prevLat = la;
    prevLng = ln;
  }
  return out;
}

export function decodePolyline(text: string, precision = 5): LatLng[] {
  const factor = 10 ** precision;
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const next = (): number | null => {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      if (index >= text.length) return null;
      byte = text.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < text.length) {
    const dLat = next();
    const dLng = next();
    if (dLat === null || dLng === null) break;
    lat += dLat;
    lng += dLng;
    points.push([lat / factor, lng / factor]);
  }
  return points;
}

/** Simplifica o trajeto (Douglas-Peucker) mantendo pontos a até `tolerance` metros da linha. */
export function simplify(points: readonly LatLng[], tolerance: number): LatLng[] {
  if (points.length < 3) return [...points];
  const first = points[0];
  if (!first) return [];
  // Projeção local em metros: precisa o bastante para distâncias de uma corrida.
  const kx = Math.cos(rad(first[0])) * (Math.PI / 180) * EARTH;
  const ky = (Math.PI / 180) * EARTH;
  const xy = points.map(([la, ln]) => [ln * kx, la * ky] as const);
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length > 0) {
    const range = stack.pop();
    if (!range) break;
    const [start, end] = range;
    const [ax, ay] = xy[start] ?? [0, 0];
    const [bx, by] = xy[end] ?? [0, 0];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    let worst = -1;
    let worstDist = tolerance;
    for (let i = start + 1; i < end; i++) {
      const [px, py] = xy[i] ?? [0, 0];
      const dist =
        len === 0
          ? Math.hypot(px - ax, py - ay)
          : Math.abs(dy * px - dx * py + bx * ay - by * ax) / len;
      if (dist > worstDist) {
        worst = i;
        worstDist = dist;
      }
    }
    if (worst > 0) {
      keep[worst] = 1;
      stack.push([start, worst], [worst, end]);
    }
  }
  return points.filter((_, i) => keep[i] === 1);
}

/** Maior trajeto salvo: o servidor aceita registros de até 64 KB. */
const MAX_ROUTE_CHARS = 30_000;

/** Trajeto compactado para salvar: simplifica mais até caber no limite. */
export function packRoute(points: readonly TrackPoint[]): string {
  const raw: LatLng[] = points.map(p => [p.lat, p.lng]);
  let tolerance = 2;
  let encoded = encodePolyline(simplify(raw, tolerance));
  while (encoded.length > MAX_ROUTE_CHARS && tolerance < 200) {
    tolerance *= 2;
    encoded = encodePolyline(simplify(raw, tolerance));
  }
  return encoded;
}

// ——— Formatação ———

const pad = (n: number) => String(n).padStart(2, '0');

/** 0:42, 12:05 ou 1:02:33. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${String(h)}:${pad(m)}:${pad(sec)}` : `${String(m)}:${pad(sec)}`;
}

/** Ritmo como 5'32" (por km), ou "–'––\"" sem dado confiável. */
export function formatPace(secondsPerKm: number | null): string {
  if (secondsPerKm === null || !Number.isFinite(secondsPerKm) || secondsPerKm > 3600)
    return '–\'––"';
  const s = Math.round(secondsPerKm);
  return `${String(Math.floor(s / 60))}'${pad(s % 60)}"`;
}

/** Quilômetros com duas casas: 5,23. */
export const formatKm = (meters: number) =>
  (Math.floor(meters / 10) / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
