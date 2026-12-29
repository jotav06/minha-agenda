import { z } from 'zod';
import type { AgendaRecord, StudyRecord } from '../../db/types';
import { toNumber } from '../../lib/forms';
import baseBank from './data/base.json';
import illustratedBank from './data/illustrated.json';
import mosaicBank from './data/mosaic.json';

export interface Question {
  id: string | number;
  category: string;
  q: string;
  /** Alternativas; `correct` é o índice da certa. */
  a: string[];
  correct: number;
  explanation: string;
  image?: string | null;
  imageAlt?: string;
  origin?: string;
  sourceTitle?: string;
  sourceUrl?: string | null;
  sourceCode?: string | null;
}

export const MOSAIC_BANK = mosaicBank as Question[];
/** Questões autorais incluídas no app (182). Não são questões oficiais do DETRAN. */
export const BUILT_IN_BANK: Question[] = [
  ...(baseBank as Question[]),
  ...(illustratedBank as Question[]),
  ...MOSAIC_BANK
];

export const SIMULATION_PREFIX = 'Simulado CNH — ';

const nationalQuestion = z.object({
  id: z.string().regex(/^BNQ-P[12]-M[1-4]-\d+$/),
  part: z.unknown().optional(),
  module: z.string().optional(),
  difficulty: z.unknown().optional(),
  question: z.string().trim().min(1).max(1200),
  correctAnswer: z.string().trim().min(1),
  wrongAnswers: z.array(z.string().trim().min(1)).length(3),
  explanation: z.string().max(2500),
  plateCode: z.string().nullish()
});
const nationalBank = z.object({
  source: z.string().optional(),
  questions: z.array(nationalQuestion).min(1).max(2500)
});

export class NationalBankError extends Error {}

/** Valida o Banco Nacional (JSON convertido pelo usuário) e o converte para `Question`. */
export function parseNationalBank(data: unknown): Question[] {
  const result = nationalBank.safeParse(data);
  if (!result.success) throw new NationalBankError('Arquivo de questões incompatível');
  const ids = new Set<string>();
  return result.data.questions.map(x => {
    if (ids.has(x.id)) throw new NationalBankError(`Questão repetida: ${x.id}`);
    ids.add(x.id);
    const plate = x.plateCode ? MOSAIC_BANK.find(p => p.sourceCode === x.plateCode) : undefined;
    return {
      id: x.id,
      category: x.module ?? 'CNH',
      q: x.question,
      a: [x.correctAnswer, ...x.wrongAnswers],
      correct: 0,
      explanation: x.explanation,
      image: plate?.image ?? null,
      imageAlt: plate ? `Representação esquemática da placa ${x.plateCode ?? ''}` : undefined,
      origin: 'banco-nacional',
      sourceTitle: 'Banco Nacional de Questões — versão 1.0',
      sourceCode: x.plateCode ?? null
    };
  });
}

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

export type QuizMode = 'all' | 'illustrated' | 'mistakes';

const isCnhStudy = (r: AgendaRecord): r is StudyRecord => r.type === 'study' && r.area === 'CNH';

export function missedQuestionIds(records: AgendaRecord[]): Set<string | number> {
  return new Set(records.filter(isCnhStudy).flatMap(r => r.cnhMistakeIds ?? []));
}

export function buildQuiz(
  bank: Question[],
  options: { category: string; mode: QuizMode; size: number; missed: Set<string | number> },
  random?: () => number
): Question[] {
  let pool = bank.filter(q => options.category === 'all' || q.category === options.category);
  if (options.mode === 'illustrated') pool = pool.filter(q => q.image);
  if (options.mode === 'mistakes') pool = pool.filter(q => options.missed.has(q.id));
  return shuffle(pool, random).slice(0, Math.min(options.size, pool.length));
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
