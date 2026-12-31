import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, type IconName } from '../../components/Icon';
import { Button, Card, Chips, ProgressBar, Status } from '../../components/ui';
import { deleteSetting, newId, saveRecord, useAllRecords } from '../../db/repository';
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
import { CnhPlanPanel } from './CnhPlanPanel';

const CREDITS_URL = `${import.meta.env.BASE_URL}assets/placas/CREDITOS.md`;
/** Na prova teórica são 30 questões e a aprovação exige 21 acertos (70%). */
const EXAM_SIZE = 30;
const PASS_RATIO = 0.7;

interface Preset {
  id: string;
  title: string;
  detail: string;
  icon: IconName;
  mode: QuizMode;
  size: number;
}

const PRESETS: Preset[] = [
  { id: 'rapido', title: 'Rápido', detail: '10 questões', icon: 'clock', mode: 'all', size: 10 },
  {
    id: 'prova',
    title: 'Como na prova',
    detail: '30 questões · passa com 21',
    icon: 'target',
    mode: 'all',
    size: EXAM_SIZE
  },
  {
    id: 'placas',
    title: 'Só placas',
    detail: '10 com placa real',
    icon: 'car',
    mode: 'signs',
    size: 10
  },
  { id: 'erros', title: 'Refazer erros', detail: '', icon: 'sync', mode: 'mistakes', size: 20 }
];

interface Answer {
  question: Question;
  choice: number;
}

interface Session {
  questions: Question[];
  category: string;
  exam: boolean;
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
  const records = useAllRecords() ?? [];
  const { bank, error } = useOfficialBank();
  const [category, setCategory] = useState('all');
  const [session, setSession] = useState<Session | null>(null);
  const categories = useMemo(() => [...new Set((bank ?? []).map(q => q.category))], [bank]);
  const stats = statsByCategory(records);
  const accuracy = new Map(
    stats.map(s => [s.category, Math.round((s.correct / Math.max(1, s.questions)) * 100)])
  );
  const missed = missedQuestionIds(records);
  const missedCount = (bank ?? []).filter(
    q => missed.has(q.id) && (category === 'all' || q.category === category)
  ).length;

  function startPlan(focus: string, size: number) {
    if (!bank) return;
    setSession({
      questions: buildQuiz(bank, { category: focus, mode: 'all', size, missed }),
      category: focus,
      exam: false
    });
  }

  function start(preset: Preset) {
    if (!bank) return;
    setSession({
      questions: buildQuiz(bank, { category, mode: preset.mode, size: preset.size, missed }),
      category,
      exam: preset.id === 'prova'
    });
  }

  return (
    <Card title="Simulado da CNH" className="span-2">
      <p className="muted">
        {bank ? `${String(bank.length)} questões` : 'Questões'} oficiais do Banco Nacional de
        Questões (Senatran), com as placas de verdade e o comentário de cada resposta.
      </p>

      {error && (
        <Status>Não deu pra carregar as questões. Confira a conexão e abra de novo.</Status>
      )}
      {!bank && !error && <p className="muted">Carregando questões…</p>}

      {bank && (
        <>
          <CnhPlanPanel
            records={records}
            categories={categories}
            stats={stats}
            onStart={startPlan}
          />
          <h4 className="subheading">Assunto</h4>
          <Chips
            label="Assunto"
            value={category}
            onChange={setCategory}
            options={[
              ['all', 'Todos'],
              ...categories.map(
                c => [c, accuracy.has(c) ? `${c} · ${String(accuracy.get(c))}%` : c] as const
              )
            ]}
          />
          <h4 className="subheading">Como você quer treinar?</h4>
          <div className="preset-grid">
            {PRESETS.map(p => (
              <button
                key={p.id}
                type="button"
                className="preset"
                disabled={p.mode === 'mistakes' && missedCount === 0}
                onClick={() => start(p)}
              >
                <span className="quick-icon">
                  <Icon name={p.icon} />
                </span>
                <strong>{p.title}</strong>
                <small>
                  {p.mode !== 'mistakes'
                    ? p.detail
                    : missedCount === 0
                      ? 'Nenhum erro pra revisar'
                      : `${String(missedCount)} pra revisar`}
                </small>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="grid-2 subheading">
        <div>
          <h4>Como você está por assunto</h4>
          {stats.length === 0 ? (
            <p className="muted">Faça um simulado e seu desempenho aparece aqui.</p>
          ) : (
            <ul className="module-stats">
              {stats.map(s => {
                const pct = Math.round((s.correct / Math.max(1, s.questions)) * 100);
                return (
                  <li key={s.category}>
                    <div className="module-stats-head">
                      <span>{s.category}</span>
                      <strong>{pct}%</strong>
                    </div>
                    <ProgressBar
                      value={pct}
                      goal={100}
                      label={`${s.category}: ${String(pct)}% de acertos`}
                    />
                    <small className="muted">
                      {s.questions} questões em {s.attempts}{' '}
                      {s.attempts === 1 ? 'simulado' : 'simulados'}
                    </small>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div>
          <h4>De onde vêm as questões</h4>
          <p className="muted">
            Banco Nacional de Questões, versão 1.0 (CNH do Brasil · Ministério dos Transportes ·
            Senatran). As placas são do Wikimedia Commons (domínio público ou CC BY-SA 3.0) e do
            mosaico oficial do CONTRAN.{' '}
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

      {session && (
        <QuizRunner
          key={session.questions.map(q => q.id).join()}
          session={session}
          onClose={() => setSession(null)}
          onRetry={questions => setSession({ ...session, questions, exam: false })}
        />
      )}
    </Card>
  );
}

/** Simulado em tela cheia: uma questão por vez, barra de progresso e resultado no fim. */
function QuizRunner({
  session,
  onClose,
  onRetry
}: {
  session: Session;
  onClose: () => void;
  onRetry: (questions: Question[]) => void;
}) {
  const { questions } = session;
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [locked, setLocked] = useState<number | null>(null);
  const runner = useRef<HTMLDivElement>(null);
  const current = questions[answers.length];
  const score = answers.filter(a => a.choice === a.question.correct).length;

  useEffect(() => {
    document.body.classList.add('sheet-open');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('sheet-open');
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  async function next() {
    if (!current || locked === null) return;
    const updated = [...answers, { question: current, choice: locked }];
    setAnswers(updated);
    setLocked(null);
    if (runner.current) runner.current.scrollTop = 0;
    if (updated.length === questions.length) await save(updated, session.category);
  }

  const position = Math.min(answers.length + 1, questions.length);
  return (
    <div
      ref={runner}
      className="quiz-runner"
      role="dialog"
      aria-modal="true"
      aria-label="Simulado da CNH"
    >
      <header className="quiz-runner-bar">
        <button
          type="button"
          className="icon-button"
          aria-label="Sair do simulado"
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
        <div className="quiz-runner-progress">
          <ProgressBar
            value={answers.length}
            goal={Math.max(1, questions.length)}
            label={`Questão ${String(position)} de ${String(questions.length)}`}
          />
        </div>
        <span className="quiz-runner-count">
          {position}/{questions.length}
        </span>
      </header>

      <div className="quiz-runner-body">
        {questions.length === 0 && (
          <div className="quiz-empty">
            <p>Nada por aqui com esse filtro.</p>
            <Button onClick={onClose}>Voltar</Button>
          </div>
        )}
        {current && (
          <QuestionView
            key={current.id}
            question={current}
            locked={locked}
            onChoose={i => {
              if (locked === null) setLocked(i);
            }}
            onNext={() => void next()}
            isLast={answers.length === questions.length - 1}
            score={score}
          />
        )}
        {questions.length > 0 && !current && (
          <Result answers={answers} exam={session.exam} onClose={onClose} onRetry={onRetry} />
        )}
      </div>
    </div>
  );
}

async function save(final: Answer[], category: string) {
  const breakdown: Record<string, { questions: number; correct: number }> = {};
  for (const { question, choice } of final) {
    const entry = (breakdown[question.category] ??= { questions: 0, correct: 0 });
    entry.questions++;
    if (choice === question.correct) entry.correct++;
  }
  await saveRecord({
    id: newId(),
    type: 'study',
    date: today(),
    area: 'CNH',
    topic: SIMULATION_PREFIX + (category === 'all' ? 'Geral' : category),
    minutes: Math.max(1, final.length),
    questions: final.length,
    correct: final.filter(a => a.choice === a.question.correct).length,
    notes: BANK_SOURCE,
    cnhBreakdown: breakdown,
    cnhMistakeIds: final.filter(a => a.choice !== a.question.correct).map(a => a.question.id)
  });
}

function QuestionView({
  question,
  locked,
  onChoose,
  onNext,
  isLast,
  score
}: {
  question: Question;
  locked: number | null;
  onChoose: (index: number) => void;
  onNext: () => void;
  isLast: boolean;
  score: number;
}) {
  const isCorrect = locked === question.correct;
  return (
    <div className="quiz">
      <p className="quiz-meta">
        <span className="pill">{question.category}</span>
        <span className="pill">{DIFFICULTY[question.difficulty] ?? ''}</span>
        <span className="muted">
          {score} {score === 1 ? 'acerto' : 'acertos'}
        </span>
      </p>
      {question.images.length > 0 && (
        <figure className="quiz-figure">
          {question.images.map((src, i) => (
            <img
              key={src}
              src={src}
              alt={`Placa ${question.plates[i] ?? ''}`}
              width={160}
              height={160}
            />
          ))}
        </figure>
      )}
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
              <span className="quiz-letter" aria-hidden="true">
                {'ABCD'[i]}
              </span>
              <span>{option}</span>
            </button>
          );
        })}
      </div>
      {locked !== null && (
        <div className={`quiz-feedback ${isCorrect ? 'is-correct' : 'is-wrong'}`} role="status">
          <p>
            <strong>{isCorrect ? 'Isso aí!' : 'Quase.'}</strong> {question.explanation}
            {question.plates.length > 0 && (
              <span className="muted"> (Placa {question.plates.join(' e ')}.)</span>
            )}
          </p>
          <Button className="btn-block" onClick={onNext}>
            {isLast ? 'Ver resultado' : 'Próxima'}
          </Button>
        </div>
      )}
    </div>
  );
}

function Result({
  answers,
  exam,
  onClose,
  onRetry
}: {
  answers: Answer[];
  exam: boolean;
  onClose: () => void;
  onRetry: (questions: Question[]) => void;
}) {
  const score = answers.filter(a => a.choice === a.question.correct).length;
  const total = answers.length;
  const pct = Math.round((score / Math.max(1, total)) * 100);
  const passed = score / Math.max(1, total) >= PASS_RATIO;
  const wrong = answers.filter(a => a.choice !== a.question.correct);
  const title = pct >= 90 ? 'Mandou muito!' : passed ? 'Aprovado!' : 'Bora revisar';
  const needed = Math.ceil(total * PASS_RATIO);

  return (
    <div className="quiz-result">
      <div className={`result-badge${passed ? ' passed' : ''}`}>
        <strong>{pct}%</strong>
        <span>
          {score}/{total}
        </span>
      </div>
      <h3>{title}</h3>
      <p className="muted">
        {!exam
          ? 'Na prova, a aprovação exige 70% de acertos.'
          : passed
            ? `Na prova você passaria: o mínimo é ${String(needed)} de ${String(total)}.`
            : `Na prova faltariam ${String(needed - score)} acertos pra passar.`}
      </p>
      <Status>Resultado salvo no seu diário de estudos.</Status>

      <div className="result-actions">
        {wrong.length > 0 && (
          <Button onClick={() => onRetry(wrong.map(a => a.question))}>
            Refazer as {wrong.length} que errei
          </Button>
        )}
        <Button variant="secondary" onClick={onClose}>
          Fechar
        </Button>
      </div>

      {wrong.length > 0 && (
        <>
          <h4 className="subheading">Pra revisar</h4>
          <ul className="review-list">
            {wrong.map(({ question, choice }) => (
              <li key={question.id}>
                <strong>{question.q}</strong>
                <span className="review-wrong">Você: {question.a[choice]}</span>
                <span className="review-right">Certa: {question.a[question.correct]}</span>
                <small className="muted">{question.explanation}</small>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
