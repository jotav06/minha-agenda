import { useEffect, useMemo, useState } from 'react';
import { Button, Card, EmptyState, Field, Status } from '../../components/ui';
import { deleteSetting, newId, saveRecord, useAllRecords } from '../../db/repository';
import type { AgendaRecord } from '../../db/types';
import { today } from '../../lib/dates';
import {
  BANK_SOURCE,
  buildQuiz,
  DIFFICULTY,
  loadOfficialBank,
  missedQuestionIds,
  SIMULATION_PREFIX,
  statsByCategory,
  type Question,
  type QuizMode
} from './questions';

const CREDITS_URL =
  'https://github.com/jotav06/minha-agenda/blob/main/frontend/public/assets/placas/CREDITOS.md';

const SIZES = [
  [5, '5 questões'],
  [10, '10 questões'],
  [20, '20 questões'],
  [30, '30 questões (como na prova)'],
  [1000, 'Todas']
] as const;

interface Answer {
  question: Question;
  choice: number;
}

/** Banco oficial, baixado (e guardado no cache offline) ao abrir o simulado. */
function useOfficialBank() {
  const [bank, setBank] = useState<Question[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    loadOfficialBank().then(
      questions => alive && setBank(questions),
      () => alive && setError(true)
    );
    // O banco importado à mão nas versões anteriores não é mais usado.
    void deleteSetting('cnhNationalBankV1');
    return () => {
      alive = false;
    };
  }, []);
  return { bank, error };
}

export function CnhQuiz() {
  const records = useAllRecords();
  const { bank, error } = useOfficialBank();
  const [mode, setMode] = useState<QuizMode>('all');
  const [category, setCategory] = useState('all');
  const [size, setSize] = useState(10);
  const [quiz, setQuiz] = useState<Question[] | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [locked, setLocked] = useState<number | null>(null);
  const categories = useMemo(() => [...new Set((bank ?? []).map(q => q.category))], [bank]);

  function start(options = { mode, category, size }, source: AgendaRecord[] = records ?? []) {
    if (!bank) return;
    setQuiz(buildQuiz(bank, { ...options, missed: missedQuestionIds(source) }));
    setAnswers([]);
    setLocked(null);
  }

  async function finish(final: Answer[]) {
    const breakdown: Record<string, { questions: number; correct: number }> = {};
    for (const { question, choice } of final) {
      const entry = (breakdown[question.category] ??= { questions: 0, correct: 0 });
      entry.questions++;
      if (choice === question.correct) entry.correct++;
    }
    const correct = final.filter(a => a.choice === a.question.correct).length;
    await saveRecord({
      id: newId(),
      type: 'study',
      date: today(),
      area: 'CNH',
      topic: SIMULATION_PREFIX + (category === 'all' ? 'Geral' : category),
      minutes: Math.max(1, final.length),
      questions: final.length,
      correct,
      notes: BANK_SOURCE,
      cnhBreakdown: breakdown,
      cnhMistakeIds: final.filter(a => a.choice !== a.question.correct).map(a => a.question.id)
    });
  }

  const current = quiz?.[answers.length];
  const score = answers.filter(a => a.choice === a.question.correct).length;
  const stats = statsByCategory(records ?? []);

  function choose(index: number) {
    if (!current || locked !== null) return;
    setLocked(index);
  }

  async function next() {
    if (!current || locked === null) return;
    const updated = [...answers, { question: current, choice: locked }];
    setAnswers(updated);
    setLocked(null);
    if (updated.length === quiz.length) await finish(updated);
  }

  const update = (patch: Partial<{ mode: QuizMode; category: string; size: number }>) => {
    const options = { mode, category, size, ...patch };
    setMode(options.mode);
    setCategory(options.category);
    setSize(options.size);
    start(options);
  };

  return (
    <Card title="Simulado da CNH" className="span-2">
      <p className="muted">
        {bank ? `${String(bank.length)} questões` : 'Questões'} oficiais do Banco Nacional de
        Questões (Senatran), com as placas de verdade. Escolha o assunto e bora treinar.
      </p>
      <div className="form-row">
        <Field label="Modo">
          <select value={mode} onChange={e => update({ mode: e.target.value as QuizMode })}>
            <option value="all">Todas as questões</option>
            <option value="signs">Só com placas</option>
            <option value="mistakes">Refazer as que errei</option>
          </select>
        </Field>
        <Field label="Assunto">
          <select value={category} onChange={e => update({ category: e.target.value })}>
            <option value="all">Todos os assuntos</option>
            {categories.map(c => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Quantidade">
          <select value={size} onChange={e => update({ size: Number(e.target.value) })}>
            {SIZES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="quiz">
        {error && (
          <Status>Não deu pra carregar as questões. Confira a conexão e abra de novo.</Status>
        )}
        {!bank && !error && <p className="muted">Carregando questões…</p>}
        {bank && quiz === null && <Button onClick={() => start()}>Começar simulado</Button>}
        {quiz?.length === 0 && (
          <EmptyState>
            Nada por aqui. Troque o filtro ou faça um simulado: as que você errar aparecem em
            &ldquo;Refazer as que errei&rdquo;.
          </EmptyState>
        )}
        {quiz && current && (
          <QuestionView
            key={current.id}
            question={current}
            position={`Questão ${String(answers.length + 1)} de ${String(quiz.length)} · ${String(score)} ${score === 1 ? 'acerto' : 'acertos'}`}
            locked={locked}
            onChoose={choose}
            onNext={() => void next()}
            isLast={answers.length === quiz.length - 1}
          />
        )}
        {quiz && quiz.length > 0 && !current && (
          <div>
            <h4>
              {resultTitle(score, quiz.length)} {score}/{quiz.length} (
              {Math.round((score / quiz.length) * 100)}%)
            </h4>
            <Status>Resultado salvo no seu diário de estudos.</Status>
            {answers.some(a => a.choice !== a.question.correct) && (
              <>
                <h4 className="subheading">Pra revisar</h4>
                <ul className="list">
                  {answers
                    .filter(a => a.choice !== a.question.correct)
                    .map(({ question }) => (
                      <li key={question.id}>
                        <div className="list-main">
                          <strong>{question.q}</strong>
                          <span className="muted">Resposta: {question.a[question.correct]}</span>
                        </div>
                      </li>
                    ))}
                </ul>
              </>
            )}
            <Button className="subheading" onClick={() => start()}>
              Fazer outro
            </Button>
          </div>
        )}
      </div>

      <div className="grid-2 subheading">
        <div>
          <h4>Como você está por assunto</h4>
          {stats.length === 0 ? (
            <p className="muted">Faça um simulado e seu desempenho aparece aqui.</p>
          ) : (
            <ul className="list">
              {stats.map(s => (
                <li key={s.category}>
                  <span>{s.category}</span>
                  <span className="pill">
                    {Math.round((s.correct / Math.max(1, s.questions)) * 100)}% · {s.attempts}{' '}
                    simulado(s)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h4>De onde vêm as questões</h4>
          <p className="muted">
            Banco Nacional de Questões, versão 1.0 (CNH do Brasil · Ministério dos Transportes ·
            Senatran), com o comentário oficial de cada resposta. As placas são do Wikimedia
            Commons, em domínio público ou CC BY-SA 3.0.{' '}
            <a href={CREDITS_URL} target="_blank" rel="noopener noreferrer">
              Ver créditos
            </a>
            .
          </p>
          <p className="muted">
            App de estudo independente, sem vínculo com o DETRAN ou a Senatran.
          </p>
        </div>
      </div>
    </Card>
  );
}

function QuestionView({
  question,
  position,
  locked,
  onChoose,
  onNext,
  isLast
}: {
  question: Question;
  position: string;
  locked: number | null;
  onChoose: (index: number) => void;
  onNext: () => void;
  isLast: boolean;
}) {
  const isCorrect = locked === question.correct;
  return (
    <div>
      <p className="muted">{position}</p>
      {question.images.length > 0 && (
        <figure className="quiz-figure">
          {question.images.map((src, i) => (
            <img
              key={src}
              src={src}
              alt={`Placa ${question.plates[i] ?? ''}`}
              loading="lazy"
              width={160}
              height={160}
            />
          ))}
        </figure>
      )}
      <p className="quiz-meta">
        <span className="pill">{question.category}</span>
        <span className="pill">{DIFFICULTY[question.difficulty] ?? ''}</span>
      </p>
      <h4 className="quiz-question">{question.q}</h4>
      <div className="quiz-choices">
        {question.a.map((option, i) => {
          let state = '';
          if (locked !== null && i === question.correct) state = ' correct';
          else if (locked === i) state = ' wrong';
          return (
            <button
              key={option}
              type="button"
              className={`quiz-choice${state}`}
              disabled={locked !== null}
              onClick={() => onChoose(i)}
            >
              {option}
            </button>
          );
        })}
      </div>
      {locked !== null && (
        <div className="quiz-feedback" role="status">
          <p>
            <strong>{isCorrect ? 'Isso aí!' : 'Quase.'}</strong> {question.explanation}
            {question.plates.length > 0 && (
              <span className="muted"> (Placa {question.plates.join(' e ')}.)</span>
            )}
          </p>
          <Button onClick={onNext}>{isLast ? 'Ver resultado' : 'Próxima'}</Button>
        </div>
      )}
    </div>
  );
}

function resultTitle(score: number, total: number): string {
  const ratio = score / Math.max(1, total);
  // Na prova teórica, a aprovação exige 70% de acertos.
  if (ratio >= 0.9) return 'Mandou muito!';
  if (ratio >= 0.7) return 'Aprovado!';
  return 'Bora revisar:';
}
