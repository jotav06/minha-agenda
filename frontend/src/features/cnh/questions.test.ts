import { describe, expect, it } from 'vitest';
import type { AgendaRecord } from '../../db/types';
import raw from './data/bnq-v1.json';
import {
  buildQuiz,
  fromRaw,
  missedQuestionIds,
  shuffle,
  shuffleChoices,
  statsByCategory,
  type RawBank
} from './questions';

const data: RawBank = raw;
const bank = fromRaw(data);
// Arquivos de placa presentes no projeto (o glob só lista; nada é carregado).
const signFiles = new Set(
  Object.keys(import.meta.glob('../../../public/assets/placas/*.png')).map(path =>
    path.replace(/^.*\//, '').replace(/\.png$/, '')
  )
);

describe('Banco Nacional de Questões (oficial)', () => {
  it('traz as questões do PDF com IDs únicos e os quatro módulos', () => {
    expect(bank.length).toBeGreaterThan(1400);
    expect(bank.length).toBeLessThanOrEqual(1500);
    expect(new Set(bank.map(q => q.id)).size).toBe(bank.length);
    expect(data.modules).toHaveLength(4);
    expect(new Set(bank.map(q => q.category))).toEqual(new Set(data.modules));
  });

  it('cada questão tem enunciado, quatro alternativas distintas e comentário', () => {
    for (const q of bank) {
      expect(q.id).toMatch(/^BNQ-P[12]-M[1-4]-\d+$/);
      expect(q.q.length).toBeGreaterThan(5);
      expect(q.a).toHaveLength(4);
      expect(q.a.every(a => a.length > 0)).toBe(true);
      expect(q.explanation.length).toBeGreaterThan(0);
      expect([0, 1, 2]).toContain(q.difficulty);
      expect(q.q + q.a.join() + q.explanation).not.toMatch(/[$●✓✗]|CNH do Brasil - Minis/);
    }
  });

  it('as placas citadas têm imagem em public/assets/placas', () => {
    expect(data.images.length).toBeGreaterThan(50);
    for (const code of data.images) {
      expect(signFiles.has(code), code).toBe(true);
    }
    const withSign = bank.filter(q => q.images.length > 0);
    expect(withSign.length).toBeGreaterThan(150);
    expect(withSign[0]?.images[0]).toMatch(/assets\/placas\/[A-Z]+-\w+\.png$/);
  });

  it('nenhuma questão "da placa acima" fica sem a imagem', () => {
    for (const q of bank.filter(x => x.q.includes('acima') && x.plates.length > 0)) {
      expect(q.images.length, q.id).toBe(q.plates.length);
    }
  });
});

describe('montagem do simulado', () => {
  it('embaralha sem perder itens', () => {
    const items = [1, 2, 3, 4, 5];
    const result = shuffle(items, () => 0.3);
    expect([...result].sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5]);
  });

  it('embaralha as alternativas e mantém o índice da correta', () => {
    const q = bank[0];
    if (!q) throw new Error('banco vazio');
    const answer = q.a[q.correct];
    let seed = 0.9;
    const shuffled = shuffleChoices(q, () => (seed = (seed * 7.3) % 1));
    expect([...shuffled.a].sort()).toEqual([...q.a].sort());
    expect(shuffled.a[shuffled.correct]).toBe(answer);
  });

  it('a correta não fica sempre na primeira posição', () => {
    const quiz = buildQuiz(bank, { category: 'all', mode: 'all', size: 40, missed: new Set() });
    expect(new Set(quiz.map(q => q.correct)).size).toBeGreaterThan(1);
  });

  it('filtra por assunto e por questões com placa', () => {
    const category = data.modules[0] ?? '';
    const quiz = buildQuiz(bank, { category, mode: 'signs', size: 10, missed: new Set() });
    expect(quiz).toHaveLength(10);
    expect(quiz.every(q => q.category === category && q.images.length > 0)).toBe(true);
  });

  it('modo de revisão usa só as questões erradas antes', () => {
    const records: AgendaRecord[] = [
      {
        type: 'study',
        id: 's',
        date: '2026-12-01',
        area: 'CNH',
        topic: 'Simulado CNH — Geral',
        minutes: 3,
        questions: 3,
        correct: 1,
        cnhMistakeIds: ['BNQ-P1-M1-1', 'BNQ-P2-M4-36']
      }
    ];
    const quiz = buildQuiz(bank, {
      category: 'all',
      mode: 'mistakes',
      size: 30,
      missed: missedQuestionIds(records)
    });
    expect(quiz.map(q => q.id).sort()).toEqual(['BNQ-P1-M1-1', 'BNQ-P2-M4-36']);
  });

  it('desempenho por assunto soma simulados mistos e os antigos sem detalhamento', () => {
    const records: AgendaRecord[] = [
      {
        type: 'study',
        id: 'a',
        date: '2026-12-01',
        area: 'CNH',
        topic: 'Simulado CNH — Geral',
        minutes: 4,
        questions: 4,
        correct: 3,
        cnhBreakdown: {
          Legislação: { questions: 2, correct: 2 },
          Sinalização: { questions: 2, correct: 1 }
        }
      },
      {
        type: 'study',
        id: 'b',
        date: '2026-12-02',
        area: 'CNH',
        topic: 'Simulado CNH — Legislação',
        minutes: 2,
        questions: 2,
        correct: 0
      },
      {
        type: 'study',
        id: 'c',
        date: '2026-12-02',
        area: 'CNH',
        topic: 'Leitura do manual',
        minutes: 30,
        questions: 0,
        correct: 0
      }
    ];
    expect(statsByCategory(records)).toEqual([
      { category: 'Legislação', questions: 4, correct: 2, attempts: 2 },
      { category: 'Sinalização', questions: 2, correct: 1, attempts: 1 }
    ]);
  });
});
