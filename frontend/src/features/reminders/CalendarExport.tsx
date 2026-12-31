import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { Button, Chips } from '../../components/ui';
import { showToast } from '../../components/toast';
import { useAreas } from '../../lib/areas';
import { useRoutine } from '../schedule/routine';
import { downloadBlob } from '../run/shareCard';
import { routineCalendar } from './calendar';

const ALARMS = [
  [0, 'Na hora'],
  [10, '10 min antes'],
  [30, '30 min antes'],
  [-1, 'Sem alarme']
] as const;

/**
 * Leva a rotina para o calendário do celular: o jeito mais confiável de ser avisado,
 * porque o alarme é do próprio sistema (funciona com o app fechado e sem internet).
 */
export function CalendarExport() {
  const { routine } = useRoutine();
  const { areas } = useAreas();
  const [alarm, setAlarm] = useState<number>(10);
  const preview = routineCalendar(routine, areas, { alarm: null });

  function exportFile() {
    const { ics, events, skipped } = routineCalendar(routine, areas, {
      alarm: alarm < 0 ? null : alarm
    });
    downloadBlob(new Blob([ics], { type: 'text/calendar;charset=utf-8' }), 'ippo-rotina.ics');
    showToast(
      `${String(events)} ${events === 1 ? 'atividade enviada' : 'atividades enviadas'} ao calendário${
        skipped ? ` (${String(skipped)} sem horário ficaram de fora)` : ''
      }.`
    );
  }

  return (
    <div className="calendar-export">
      <p className="muted">
        A rotina vira eventos semanais no calendário do seu celular, com alarme. O aviso vem do
        próprio celular: funciona com o app fechado e sem internet.
      </p>
      <Chips label="Alarme" options={ALARMS} value={alarm} onChange={setAlarm} />
      <Button onClick={exportFile} disabled={preview.events === 0}>
        <Icon name="calendar" size={18} /> Adicionar ao meu calendário
      </Button>
      {preview.events === 0 && (
        <p className="muted">Coloque horário nas atividades da rotina para poder exportar.</p>
      )}
      <details className="calendar-help">
        <summary>Como importar</summary>
        <ul>
          <li>
            <strong>iPhone:</strong> toque no arquivo baixado e em “Adicionar todos”.
          </li>
          <li>
            <strong>Android:</strong> abra o arquivo com o app de calendário (Samsung Calendário
            importa direto). No Google Agenda, importe pelo computador em calendar.google.com →
            Configurações → Importar e exportar.
          </li>
          <li>
            Mudou a rotina? Exporte de novo. Se o calendário duplicar os eventos, apague os antigos
            antes de importar.
          </li>
        </ul>
      </details>
    </div>
  );
}
