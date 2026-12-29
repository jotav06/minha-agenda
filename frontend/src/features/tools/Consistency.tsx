import { useState } from 'react';
import { Card, Field } from '../../components/ui';
import { useAllRecords } from '../../db/repository';
import { daysInMonth, today } from '../../lib/dates';

export function Consistency() {
  const records = useAllRecords() ?? [];
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const active = new Set(
    records
      .filter(r => (r.type === 'workout' || r.type === 'study') && r.date.startsWith(month))
      .map(r => (r.type === 'workout' || r.type === 'study' ? r.date : ''))
  );
  const valid = /^\d{4}-\d{2}$/.test(month);

  return (
    <Card title="Calendário de consistência">
      <Field label="Mês">
        <input type="month" value={month} onChange={e => setMonth(e.target.value)} />
      </Field>
      {valid && (
        <div className="calendar subheading" aria-label={`${active.size} dias com atividade`}>
          {Array.from({ length: daysInMonth(month) }, (_, i) => {
            const day = `${month}-${String(i + 1).padStart(2, '0')}`;
            const on = active.has(day);
            return (
              <span
                key={day}
                className={`calendar-day${on ? ' active' : ''}`}
                title={on ? `${day}: atividade registrada` : day}
              >
                {i + 1}
              </span>
            );
          })}
        </div>
      )}
      <p className="muted">Dias com treinos ou estudos registrados. Descanso não é falha.</p>
    </Card>
  );
}
