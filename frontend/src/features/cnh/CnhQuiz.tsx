import { useMemo, useState, type ChangeEvent } from 'react';
import { Button, Card, EmptyState, Field, Status } from '../../components/ui';
import { newId, saveRecord, saveSetting, useAllRecords, useSetting } from '../../db/repository';
import type { AgendaRecord } from '../../db/types';
import { today } from '../../lib/dates';
import {
  BUILT_IN_BANK,
  buildQuiz,
  missedQuestionIds,
  NationalBankError,
  parseNationalBank,
  SIMULATION_PREFIX,
  statsByCategory,
  type Question,
  type QuizMode
} from './questions';

const SIZES = [
  [5, '5 questões'],
  [10, '10 questões'],
  [20, '20 questões'],
  [30, '30 questões (simulado)'],
  [1000, 'Todas disponíveis']
] as const;

interface Answer {
  question: Question;
  choice: number;
}

function useQuestionBank() {
  const national = useSetting('cnhNationalBankV1');
  return useMemo(() => {
    if (!national) return { bank: BUILT_IN_BANK, nationalCount: 0, error: '' };
    try {
      const questions = parseNationalBank(national);
      return { bank: [...questions, ...BUILT_IN_BANK], nationalCount: questions.length, error: '' };
    } catch (err) {
      return { bank: BUILT_IN_BANK, nationalCount: 0, error: (err as Error).message };
    }
  }, [national]);
}

export function CnhQuiz() {
  const records = useAllRecords();
  const { bank, nationalCount, error } = useQuestionBank();
  const [mode, setMode] = useState<QuizMode>('all');
  const [category, setCategory] = useState('all');
  const [size, setSize] = useState(10);
  const [quiz, setQuiz] = useState<Question[] | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [importMessage, setImportMessage] = useState('');
  const [locked, setLocked] = useState<number | null>(null);
  const categories = useMemo(() => [...new Set(bank.map(q => q.category))].sort(), [bank]);

  function start(options = { mode, category, size }, source: AgendaRecord[] = records ?? []) {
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
      notes: 'Questões educativas não oficiais',
      cnhBreakdown: breakdown,
      cnhMistakeIds: final.filter(a => a.choice !== a.question.correct).map(a => a.question.id)
    });
  }

  async function importNational(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > 6_000_000) throw new NationalBankError('Arquivo maior que 6 MB');
      const parsed = JSON.parse(await file.text()) as { source?: string; questions: unknown[] };
      const questions = parseNationalBank(parsed);
      await saveSetting('cnhNationalBankV1', {
        source: parsed.source ?? 'Banco Nacional de Questões — v1.0',
        questions: parsed.questions
      });
      setImportMessage(`Importadas ${questions.length} questões. Seu histórico foi preservado.`);
    } catch (err) {
      setImportMessage(`Não foi possível importar: ${err instanceof Error ? err.message : 'erro'}`);
    } finally {
      input.value = '';
    }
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
    <Card title="Simulados da CNH" className="span-2">
      <p className="muted">
        Questões educativas autorais, não oficiais. Confira a legislação e o material atualizado do
        DETRAN.
      </p>
      <div className="form-row">
        <Field label="Modo">
          <select value={mode} onChange={e => update({ mode: e.target.value as QuizMode })}>
            <option value="all">Todas</option>
            <option value="illustrated">Ilustradas</option>
            <option value="mistakes">Revisar erros</option>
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
        {quiz === null && (
          <Button onClick={() => start()}>
            Começar simulado ({bank.length} questões no banco)
          </Button>
        )}
        {quiz?.length === 0 && (
          <EmptyState>
            Nenhuma questão encontrada. Escolha outro filtro ou conclua um simulado para registrar
            erros.
          </EmptyState>
        )}
        {quiz && current && (
          <QuestionView
            key={String(current.id)}
            question={current}
            position={`Questão ${answers.length + 1} de ${quiz.length} · ${score} acertos`}
            locked={locked}
            onChoose={choose}
            onNext={() => void next()}
            isLast={answers.length === quiz.length - 1}
          />
        )}
        {quiz && quiz.length > 0 && !current && (
          <div>
            <h4>
              Simulado concluído: {score}/{quiz.length} acertos (
              {Math.round((score / quiz.length) * 100)}%)
            </h4>
            <Status>Resultado salvo no histórico de estudos.</Status>
            {answers.some(a => a.choice !== a.question.correct) && (
              <>
                <h4 className="subheading">Revisar questões erradas</h4>
                <ul className="list">
                  {answers
                    .filter(a => a.choice !== a.question.correct)
                    .map(({ question }) => (
                      <li key={String(question.id)}>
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
              Novo simulado
            </Button>
          </div>
        )}
      </div>

      <div className="grid-2 subheading">
        <div>
          <h4>Seu desempenho por assunto</h4>
          {stats.length === 0 ? (
            <p className="muted">Conclua um simulado para ver seu desempenho.</p>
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
          <h4>Banco Nacional de Questões (opcional)</h4>
          <p className="muted">
            {nationalCount
              ? `${nationalCount} questões do Banco Nacional carregadas, além das ${BUILT_IN_BANK.length} autorais.`
              : 'Importe o JSON convertido do Banco Nacional. Ele fica salvo neste aparelho e entra no backup.'}
          </p>
          {error && <Status>Banco salvo inválido: {error}</Status>}
          <label className="btn btn-secondary">
            Importar JSON
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={e => void importNational(e)}
            />
          </label>
          {importMessage && <Status>{importMessage}</Status>}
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
      {question.image && (
        <figure className="quiz-figure">
          <img
            src={question.image}
            alt={question.imageAlt ?? 'Ilustração educativa'}
            loading="lazy"
          />
        </figure>
      )}
      <p>
        <span className="pill">{question.category}</span>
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
            <strong>{isCorrect ? 'Correto!' : 'Resposta incorreta.'}</strong> {question.explanation}
          </p>
          {question.sourceUrl && (
            <a href={question.sourceUrl} target="_blank" rel="noopener noreferrer">
              Referência temática: {question.sourceTitle}
            </a>
          )}
          {question.origin === 'autoral' && <p className="muted">Questão autoral, não oficial.</p>}
          <Button onClick={onNext}>{isLast ? 'Concluir simulado' : 'Próxima questão'}</Button>
        </div>
      )}
    </div>
  );
}
