import type { AgendaRecord, StudyRecord } from '../../db/types';
import { toNumber } from '../../lib/forms';

/**
 * Formato de `data/bnq-v1.json`, gerado por `scripts/cnh/build_bank.py` a partir do
 * PDF oficial do Banco Nacional de Questões (Senatran, versão 1.0).
 */
export interface RawQuestion {
  /** `BNQ-P{parte}-M{módulo}-{número}`, como no PDF. */
  id: string;
  /** Módulo (1 a 4). */
  m: number;
  /** Dificuldade: 0 fácil, 1 intermediária, 2 difícil. */
  d: number;
  q: string;
  /** Alternativa correta. */
  c: string;
  /** As três alternativas incorretas. */
  w: string[];
  /** Comentário oficial. */
  e: string;
  /** Códigos das placas citadas (ex.: R-1). */
  p?: string[];
}

export interface RawBank {
  source: string;
  modules: string[];
  /** Placas com imagem em `public/assets/placas/`. */
  images: string[];
  questions: RawQuestion[];
}

export interface Question {
  id: string;
  category: string;
  difficulty: number;
  q: string;
  /** Alternativas; `correct` é o índice da certa. */
  a: string[];
  correct: number;
  explanation: string;
  plates: string[];
  images: string[];
}

export const DIFFICULTY = ['Fácil', 'Intermediária', 'Difícil'] as const;
export const BANK_SOURCE = 'Banco Nacional de Questões — v1.0 (Senatran)';
export const SIMULATION_PREFIX = 'Simulado CNH — ';

const signUrl = (code: string) => `${import.meta.env.BASE_URL}assets/placas/${code}.png`;

/** Converte o banco gerado; a alternativa correta fica em 0 até o simulado embaralhar. */
export function fromRaw(bank: RawBank): Question[] {
  const withImage = new Set(bank.images);
  return bank.questions.map(x => {
    const plates = x.p ?? [];
    return {
      id: x.id,
      category: bank.modules[x.m - 1] ?? 'CNH',
      difficulty: x.d,
      q: x.q,
      a: [x.c, ...x.w],
      correct: 0,
      explanation: x.e,
      plates,
      images: plates.filter(p => withImage.has(p)).map(signUrl)
    };
  });
}

let cache: Promise<Question[]> | undefined;

/** Baixa o banco oficial (≈1.500 questões) só quando o simulado é aberto. */
export function loadOfficialBank(): Promise<Question[]> {
  cache ??= import('./data/bnq-v1.json').then(m => fromRaw(m.default));
  return cache;
}

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

/** Embaralha as alternativas e recalcula o índice da correta. */
export function shuffleChoices(question: Question, random: () => number = Math.random): Question {
  const order = shuffle(
    question.a.map((_, i) => i),
    random
  );
  return {
    ...question,
    a: order.map(i => question.a[i] ?? ''),
    correct: order.indexOf(question.correct)
  };
}

export type QuizMode = 'all' | 'signs' | 'mistakes';

export const isCnhStudy = (r: AgendaRecord): r is StudyRecord =>
  r.type === 'study' && r.area === 'CNH';

export function missedQuestionIds(records: AgendaRecord[]): Set<string | number> {
  return new Set(records.filter(isCnhStudy).flatMap(r => r.cnhMistakeIds ?? []));
}

export function buildQuiz(
  bank: Question[],
  options: { category: string; mode: QuizMode; size: number; missed: Set<string | number> },
  random?: () => number
): Question[] {
  let pool = bank.filter(q => options.category === 'all' || q.category === options.category);
  if (options.mode === 'signs') pool = pool.filter(q => q.images.length > 0);
  if (options.mode === 'mistakes') pool = pool.filter(q => options.missed.has(q.id));
  return shuffle(pool, random)
    .slice(0, Math.min(options.size, pool.length))
    .map(q => shuffleChoices(q, random));
}

export interface CategoryStats {
  category: string;
  questions: number;
  correct: number;
  attempts: number;
}

/** Acertos por assunto, somando todos os simulados (inclusive os mistos). */
export function statsByCategory(records: AgendaRecord[]): CategoryStats[] {
  const groups = new Map<string, CategoryStats>();
  for (const r of records.filter(isCnhStudy)) {
    if (!r.topic.startsWith(SIMULATION_PREFIX)) continue;
    const breakdown = r.cnhBreakdown
      ? Object.entries(r.cnhBreakdown)
      : [
          [
            r.topic.slice(SIMULATION_PREFIX.length),
            { questions: r.questions, correct: r.correct }
          ] as const
        ];
    for (const [category, score] of breakdown) {
      const item = groups.get(category) ?? { category, questions: 0, correct: 0, attempts: 0 };
      item.questions += Math.max(0, toNumber(score.questions));
      item.correct += Math.max(0, toNumber(score.correct));
      item.attempts++;
      groups.set(category, item);
    }
  }
  return [...groups.values()].sort((a, b) => a.category.localeCompare(b.category));
}
