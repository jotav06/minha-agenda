import { describe, expect, it } from 'vitest';
import {
  addFix,
  caloriesFor,
  currentPace,
  decodePolyline,
  encodePolyline,
  formatDuration,
  formatKm,
  formatPace,
  haversine,
  movingMs,
  packRoute,
  paceOf,
  pauseTrack,
  resumeTrack,
  simplify,
  splitsOf,
  startTrack,
  type Fix,
  type LatLng,
  type Track
} from './geo';

const START = { lat: -23.55, lng: -46.63 };
/** Graus de latitude para andar `m` metros para o norte. */
const north = (m: number) => m / 111_195;

/** Leituras a cada `every` segundos andando `speed` m/s para o norte. */
function walkNorth(track: Track, from: number, count: number, speed: number, every = 5): Track {
  let t = track;
  const lastLat = t.points.at(-1)?.lat ?? START.lat;
  for (let i = 1; i <= count; i++) {
    const fix: Fix = {
      lat: lastLat + north(speed * every * i),
      lng: START.lng,
      t: from + i * every * 1000,
      accuracy: 8
    };
    t = addFix(t, fix);
  }
  return t;
}

describe('haversine', () => {
  it('mede 1 km para o norte', () => {
    expect(haversine(START, { lat: START.lat + north(1000), lng: START.lng })).toBeCloseTo(1000, 0);
  });
});

describe('addFix', () => {
  it('soma a distância entre leituras boas', () => {
    let t = startTrack('run', 0);
    t = addFix(t, { ...START, t: 0, accuracy: 5 });
    t = walkNorth(t, 0, 20, 3); // 20 leituras de 15 m
    expect(t.distance).toBeCloseTo(300, 0);
    expect(t.points).toHaveLength(21);
  });

  it('ignora leituras imprecisas, saltos e a tremida de quem está parado', () => {
    let t = startTrack('run', 0);
    t = addFix(t, { ...START, t: 0, accuracy: 5 });
    t = addFix(t, { lat: START.lat + north(50), lng: START.lng, t: 5000, accuracy: 80 });
    t = addFix(t, { lat: START.lat + north(500), lng: START.lng, t: 10_000, accuracy: 5 });
    t = addFix(t, { lat: START.lat + north(2), lng: START.lng, t: 15_000, accuracy: 5 });
    expect(t.distance).toBe(0);
    expect(t.points).toHaveLength(1);
  });

  it('não soma o trecho percorrido durante a pausa', () => {
    let t = startTrack('walk', 0);
    t = addFix(t, { ...START, t: 0, accuracy: 5 });
    t = walkNorth(t, 0, 4, 1.5); // 30 m em 20 s
    t = pauseTrack(t, 20_000);
    t = addFix(t, { lat: START.lat + north(300), lng: START.lng, t: 60_000, accuracy: 5 });
    expect(t.points).toHaveLength(5);
    t = resumeTrack(t, 120_000);
    t = addFix(t, { lat: START.lat + north(400), lng: START.lng, t: 120_000, accuracy: 5 });
    t = addFix(t, { lat: START.lat + north(410), lng: START.lng, t: 125_000, accuracy: 5 });
    expect(t.distance).toBeCloseTo(40, 0);
    expect(movingMs(t, 125_000)).toBe(25_000);
  });

  it('conta a subida só acima da oscilação do GPS', () => {
    let t = startTrack('run', 0);
    const alts = [800, 801, 799, 804, 808, 806, 812];
    alts.forEach((alt, i) => {
      t = addFix(t, {
        lat: START.lat + north(15 * i),
        lng: START.lng,
        t: i * 5000,
        accuracy: 5,
        alt
      });
    });
    expect(t.elevationGain).toBe(12);
  });
});

describe('ritmo e parciais', () => {
  it('calcula o ritmo médio e o dos últimos segundos', () => {
    expect(paceOf(1000, 330)).toBe(330);
    expect(paceOf(10, 5)).toBeNull();
    let t = startTrack('run', 0);
    t = addFix(t, { ...START, t: 0, accuracy: 5 });
    t = walkNorth(t, 0, 24, 3.333); // ~5'00"/km
    expect(currentPace(t)).toBeCloseTo(300, -1);
  });

  it('marca o tempo de cada km completo', () => {
    let t = startTrack('run', 0);
    t = addFix(t, { ...START, t: 0, accuracy: 5 });
    t = walkNorth(t, 0, 50, 4); // 1 km em 250 s
    t = walkNorth(t, 250_000, 60, 2.5, 8); // mais 1,2 km a 400 s/km
    const splits = splitsOf(t.points);
    expect(splits).toHaveLength(2);
    expect(splits[0]).toBeCloseTo(250, -1);
    expect(splits[1]).toBeCloseTo(400, -1);
  });
});

describe('calorias', () => {
  it('estima pelo peso e pela distância', () => {
    expect(caloriesFor('run', 5000, 70)).toBe(350);
    expect(caloriesFor('walk', 5000, 70)).toBe(245);
  });
});

describe('trajeto', () => {
  it('codifica e decodifica no formato encoded polyline', () => {
    const pts: LatLng[] = [
      [38.5, -120.2],
      [40.7, -120.95],
      [43.252, -126.453]
    ];
    expect(encodePolyline(pts)).toBe('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
    expect(decodePolyline(encodePolyline(pts))).toEqual(pts);
  });

  it('remove pontos alinhados e mantém as curvas', () => {
    const line: LatLng[] = Array.from({ length: 50 }, (_, i) => [
      START.lat + north(i * 10),
      START.lng
    ]);
    const corner: LatLng = [START.lat + north(490), START.lng + 0.005];
    const out = simplify([...line, corner], 2);
    expect(out).toHaveLength(3);
  });

  it('cabe no limite de tamanho do servidor', () => {
    let t = startTrack('run', 0);
    t = addFix(t, { ...START, t: 0, accuracy: 5 });
    for (let i = 1; i < 20_000; i++)
      t.points.push({
        lat: START.lat + Math.sin(i / 7) * 0.003,
        lng: START.lng + Math.cos(i / 11) * 0.003,
        t: i * 1000,
        a: i * 1000
      });
    expect(packRoute(t.points).length).toBeLessThanOrEqual(30_000);
  });
});

describe('formatação', () => {
  it('formata tempo, ritmo e distância', () => {
    expect(formatDuration(42)).toBe('0:42');
    expect(formatDuration(3753)).toBe('1:02:33');
    expect(formatPace(332)).toBe('5\'32"');
    expect(formatPace(null)).toBe('–\'––"');
    expect(formatKm(5238)).toBe('5,23');
  });
});
