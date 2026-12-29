import { useCallback, useEffect, useRef, useState } from 'react';

export const formatClock = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

/**
 * Contagem regressiva baseada em horário de término (não em contagem de ticks), para não
 * atrasar quando o navegador reduz timers em segundo plano.
 */
export function useCountdown(totalSeconds: number) {
  const [remaining, setRemaining] = useState(totalSeconds);
  const [running, setRunning] = useState(false);
  const [duration, setDuration] = useState(totalSeconds);
  const deadline = useRef(0);

  // Mudou a duração com o timer parado: recomeça do novo valor (ajuste durante a renderização,
  // sem efeito: https://react.dev/learn/you-might-not-need-an-effect).
  if (duration !== totalSeconds && !running) {
    setDuration(totalSeconds);
    setRemaining(totalSeconds);
  }

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) setRunning(false);
    }, 250);
    return () => clearInterval(id);
  }, [running]);

  const start = useCallback(() => {
    if (running) return;
    const from = remaining > 0 ? remaining : totalSeconds;
    deadline.current = Date.now() + from * 1000;
    setRemaining(from);
    setRunning(true);
  }, [running, remaining, totalSeconds]);

  const pause = useCallback(() => setRunning(false), []);
  const reset = useCallback(() => {
    setRunning(false);
    setRemaining(totalSeconds);
  }, [totalSeconds]);

  return { remaining, running, finished: remaining === 0, start, pause, reset };
}
