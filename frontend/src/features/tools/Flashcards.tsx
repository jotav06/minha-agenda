import { useState, type SubmitEvent } from 'react';
import { Button, Card, DeleteButton, EmptyState, Field } from '../../components/ui';
import { deleteRecord, newId, saveRecord, useRecords } from '../../db/repository';
import { readForm } from '../../lib/forms';
import type { FlashcardRecord } from '../../db/types';
import { today } from '../../lib/dates';
import { dueCards, INTERVALS, reschedule } from './flashcards';

export function Flashcards() {
  const cards = useRecords('flashcard') ?? [];
  const due = dueCards(cards);
  const [revealed, setRevealed] = useState(false);
  const current = due[0];

  async function add(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = readForm(form);
    await saveRecord({
      id: newId(),
      type: 'flashcard',
      front: data.text('front'),
      back: data.text('back'),
      due: today(),
      interval: 0
    });
    form.reset();
  }

  async function review(card: FlashcardRecord, days: number) {
    await saveRecord(reschedule(card, days));
    setRevealed(false);
  }

  return (
    <Card title="Flashcards de inglês">
      <div className="flashcard">
        {current ? (
          <>
            <p className="muted">{due.length} cartão(ões) para revisar</p>
            <p className="flashcard-front">{current.front}</p>
            {revealed ? (
              <>
                <p className="flashcard-back">{current.back}</p>
                <div className="actions">
                  {INTERVALS.map(([label, days]) => (
                    <Button
                      key={days}
                      variant="secondary"
                      onClick={() => void review(current, days)}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
              </>
            ) : (
              <Button onClick={() => setRevealed(true)}>Mostrar resposta</Button>
            )}
          </>
        ) : (
          <EmptyState icon="sparkle">Nenhum cartão para revisar hoje. Bom trabalho!</EmptyState>
        )}
      </div>

      <form className="form subheading" onSubmit={e => void add(e)}>
        <Field label="Palavra ou expressão em inglês">
          <input name="front" maxLength={120} required />
        </Field>
        <Field label="Tradução ou resposta">
          <input name="back" maxLength={240} required />
        </Field>
        <Button type="submit">Adicionar cartão</Button>
      </form>

      {cards.length > 0 && (
        <details className="subheading">
          <summary>Todos os cartões ({cards.length})</summary>
          <ul className="list">
            {cards.map(c => (
              <li key={c.id}>
                <span className="list-main">
                  {c.front} → {c.back}
                </span>
                <DeleteButton onConfirm={() => void deleteRecord(c.id)} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}
