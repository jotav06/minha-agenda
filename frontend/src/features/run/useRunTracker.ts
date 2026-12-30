import { useCallback, useEffect, useState } from 'react';
import {
  addFix,
  isPaused,
  MAX_ACCURACY,
  pauseTrack,
  resumeTrack,
  startTrack,
  type RunKind,
  type Track
} from './geo';

/** Corrida em andamento, salva a cada leitura: sobrevive a recarregar ou fechar o app. */
const STORAGE_KEY = 'minha-agenda:corrida-em-andamento';

export type GpsStatus = 'off' | 'searching' | 'ok' | 'weak' | 'denied' | 'unavailable';

function loadTrack(): Track | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const t = JSON.parse(raw) as Partial<Track>;
    if (!Array.isArray(t.points) || typeof t.startedAt !== 'number') return null;
    // Ao reabrir, a corrida volta pausada: o tempo fora do app não conta como movimento.
    return pauseTrack(t as Track, Date.now());
  } catch {
    return null;
  }
}

function saveTrack(track: Track | null) {
  try {
    if (track) localStorage.setItem(STORAGE_KEY, JSON.stringify(track));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Sem espaço ou em modo privado: a corrida continua só na memória.
  }
}

/** Mantém a tela acesa: com ela apagada, o navegador para de receber o GPS. */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock
        .request('screen')
        .then(l => {
          if (cancelled) void l.release();
          else lock = l;
        })
        .catch(() => undefined);
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, [active]);
}

/**
 * Grava uma corrida com o GPS do aparelho. A posição chega por `watchPosition`;
 * o relógio anda a cada segundo para o tempo e o ritmo na tela.
 */
export function useRunTracker() {
  const [initial] = useState(loadTrack);
  const [track, setTrack] = useState<Track | null>(initial);
  const [recovered, setRecovered] = useState(initial !== null);
  const [gps, setGps] = useState<Exclude<GpsStatus, 'off' | 'unavailable'>>('searching');
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const hasGps = typeof navigator !== 'undefined' && 'geolocation' in navigator;

  const recording = track !== null && !isPaused(track);
  const watching = track !== null;

  useEffect(() => {
    saveTrack(track);
  }, [track]);

  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [recording]);

  useEffect(() => {
    if (!watching || !hasGps) return;
    const id = navigator.geolocation.watchPosition(
      pos => {
        const { latitude, longitude, accuracy, altitude } = pos.coords;
        setHere({ lat: latitude, lng: longitude });
        setGps(accuracy > MAX_ACCURACY ? 'weak' : 'ok');
        setTrack(t =>
          t
            ? addFix(t, {
                lat: latitude,
                lng: longitude,
                t: pos.timestamp,
                accuracy,
                alt: altitude
              })
            : t
        );
      },
      err => setGps(err.code === err.PERMISSION_DENIED ? 'denied' : 'weak'),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [watching, hasGps]);

  useWakeLock(recording);

  const start = useCallback((kind: RunKind) => {
    setRecovered(false);
    setGps('searching');
    const at = Date.now();
    setNow(at);
    setTrack(startTrack(kind, at));
  }, []);
  const pause = useCallback(() => setTrack(t => (t ? pauseTrack(t, Date.now()) : t)), []);
  const resume = useCallback(() => {
    setNow(Date.now());
    setTrack(t => (t ? resumeTrack(t, Date.now()) : t));
  }, []);
  /** Encerra a gravação e devolve a corrida (pausada) para o resumo. */
  const finish = useCallback(() => {
    const at = Date.now();
    setNow(at);
    setTrack(t => (t ? pauseTrack(t, at) : t));
  }, []);
  const clear = useCallback(() => {
    setTrack(null);
    setRecovered(false);
  }, []);

  const status: GpsStatus = !watching ? 'off' : hasGps ? gps : 'unavailable';

  return {
    track,
    gps: status,
    here,
    now,
    recovered,
    start,
    pause,
    resume,
    finish,
    clear
  };
}
