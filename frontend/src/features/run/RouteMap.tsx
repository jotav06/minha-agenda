import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LatLng } from './geo';

/**
 * Mapa com o trajeto, com os blocos públicos do OpenStreetMap (gratuitos e sem chave).
 * No tema escuro, um filtro de CSS escurece o mapa. Sem internet o mapa fica vazio,
 * mas o trajeto continua sendo gravado e desenhado.
 */
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">colaboradores do OpenStreetMap</a>';

const cssVar = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export default function RouteMap({
  points,
  here,
  follow = false,
  label
}: {
  points: readonly LatLng[];
  /** Posição atual (mesmo antes da primeira leitura boa). */
  here?: { lat: number; lng: number } | null;
  /** Corrida ao vivo: acompanha a última posição em vez de enquadrar o trajeto todo. */
  follow?: boolean;
  label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const line = useRef<L.Polyline | null>(null);
  const start = useRef<L.CircleMarker | null>(null);
  const dot = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    if (!box.current) return;
    const accent = cssVar('--accent') || '#c6f135';
    const m = L.map(box.current, {
      zoomControl: false,
      attributionControl: true,
      center: [-15.78, -47.93],
      zoom: 4
    });
    L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    line.current = L.polyline([], {
      color: accent,
      weight: 5,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round'
    }).addTo(m);
    start.current = L.circleMarker([0, 0], {
      radius: 6,
      color: '#0c0d10',
      weight: 2,
      fillColor: '#ffffff',
      fillOpacity: 1
    });
    dot.current = L.circleMarker([0, 0], {
      radius: 8,
      color: '#0c0d10',
      weight: 3,
      fillColor: accent,
      fillOpacity: 1
    });
    map.current = m;
    // O contêiner pode ganhar tamanho depois (abas, folha deslizante).
    const resize =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => m.invalidateSize());
    resize?.observe(box.current);
    return () => {
      resize?.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !line.current || !start.current || !dot.current) return;
    line.current.setLatLngs(points as LatLng[]);
    const first = points[0];
    const last = points.at(-1);
    const current: LatLng | undefined = here ? [here.lat, here.lng] : last;
    if (first) start.current.setLatLng(first).addTo(m);
    else start.current.remove();
    if (follow && current) {
      dot.current.setLatLng(current).addTo(m);
      m.setView(current, Math.max(m.getZoom(), 16), { animate: true });
    } else {
      dot.current.remove();
      if (last && !follow) {
        dot.current.setLatLng(last).addTo(m);
        m.fitBounds(L.latLngBounds(points as LatLng[]), { padding: [28, 28], maxZoom: 17 });
      }
    }
  }, [points, here, follow]);

  return <div ref={box} className="route-map" role="img" aria-label={label} />;
}
