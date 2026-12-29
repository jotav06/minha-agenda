import { useState } from 'react';
import { Button, Card, Field, Status } from '../../components/ui';
import { newId, saveRecord } from '../../db/repository';
import type { StudyArea } from '../../db/types';
import { today } from '../../lib/dates';
import { formatClock, useCountdown } from './useCountdown';

function Controls({ timer }: { timer: ReturnType<typeof useCountdown> }) {
  return (
    <div className="actions">
      <Button onClick={timer.start} disabled={timer.running}>
        Iniciar
      </Button>
      <Button variant="secondary" onClick={timer.pause} disabled={!timer.running}>
        Pausar
      </Button>
      <Button variant="secondary" onClick={timer.reset}>
        Reiniciar
      </Button>
    </div>
  );
}

export function RestTimer() {
  const [seconds, setSeconds] = useState(90);
  const timer = useCountdown(seconds);
  return (
    <Card title="Cronômetro de descanso">
      <p className="clock" aria-live="off">
        {formatClock(timer.remaining)}
      </p>
      <Field label="Descanso (segundos)">
        <input
          type="number"
          min={10}
          max={1800}
          value={seconds}
          onChange={e => setSeconds(Math.max(10, Number(e.target.value) || 10))}
        />
      </Field>
      <Controls timer={timer} />
      {timer.finished && <Status>Descanso concluído.</Status>}
      <p className="muted">Funciona enquanto o app estiver aberto.</p>
    </Card>
  );
}

export function Pomodoro() {
  const [minutes, setMinutes] = useState(25);
  const [area, setArea] = useState<StudyArea>('Faculdade');
  const [message, setMessage] = useState('');
  const timer = useCountdown(minutes * 60);

  async function saveSession() {
    if (!timer.finished) {
      setMessage('Conclua a sessão antes de salvar.');
      return;
    }
    await saveRecord({
      id: newId(),
      type: 'study',
      date: today(),
      area,
      topic: 'Sessão Pomodoro',
      minutes,
      questions: 0,
      correct: 0,
      notes: 'Registrado no modo foco'
    });
    timer.reset();
    setMessage('Sessão salva no histórico de estudos.');
  }

  return (
    <Card title="Modo foco (Pomodoro)">
      <p className="clock">{formatClock(timer.remaining)}</p>
      <div className="form-row">
        <Field label="Minutos por sessão">
          <input
            type="number"
            min={1}
            max={120}
            value={minutes}
            onChange={e => setMinutes(Math.min(120, Math.max(1, Number(e.target.value) || 1)))}
          />
        </Field>
        <Field label="Área">
          <select value={area} onChange={e => setArea(e.target.value as StudyArea)}>
            <option>Faculdade</option>
            <option>Inglês</option>
            <option>CNH</option>
          </select>
        </Field>
      </div>
      <Controls timer={timer} />
      <Button variant="secondary" className="subheading" onClick={() => void saveSession()}>
        Salvar sessão concluída
      </Button>
      {message && <Status>{message}</Status>}
    </Card>
  );
}
