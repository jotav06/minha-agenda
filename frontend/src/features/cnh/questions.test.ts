import { describe, expect, it } from 'vitest';
import type { AgendaRecord } from '../../db/types';
import baseBank from './data/base.json';
import illustratedBank from './data/illustrated.json';
import mosaicBank from './data/mosaic.json';
import {
  BUILT_IN_BANK,
  buildQuiz,
  missedQuestionIds,
  NationalBankError,
  parseNationalBank,
  shuffle,
  statsByCategory
} from './questions';

describe('bancos de questões incluídos', () => {
  it('têm 100 + 50 + 32 questões com IDs únicos', () => {
    expect(baseBank).toHaveLength(100);
    expect(illustratedBank).toHaveLength(50);
    expect(mosaicBank).toHaveLength(32);
    expect(new Set(BUILT_IN_BANK.map(q => q.id)).size).toBe(182);
    expect(new Set(baseBank.map(q => q.category)).size).toBe(5);
  });

  it.each(BUILT_IN_BANK.map(q => [q.id, q] as const))('questão %s é válida', (_id, q) => {
    expect(q.a).toHaveLength(3);
    expect(q.a[q.correct]).toBeTruthy();
    expect(q.explanation).toContain(q.a[q.correct]);
  });

  it('ilustradas usam imagens locais e as do mosaico têm código de placa', () => {
    for (const q of illustratedBank) expect(q.image.startsWith('./assets/cnh/')).toBe(true);
    expect(new Set(mosaicBank.map(q => q.sourceCode)).size).toBe(16);
    for (const q of mosaicBank) expect(q.image.startsWith('data:image/svg+xml')).toBe(true);
  });
});

const national = {
  source: 'teste',
  questions: [
    {
      id: 'BNQ-P1-M1-1',
      module: 'Legislação',
      question: 'O que indica a placa R-1?',
      correctAnswer: 'Parada obrigatória',
      wrongAnswers: ['Siga', 'Dê preferência', 'Proibido estacionar'],
      explanation: 'A placa R-1 indica parada obrigatória.',
      plateCode: 'R-1'
    }
  ]
};

describe('Banco Nacional', () => {
  it('converte para o formato do quiz e liga a placa ao desenho do mosaico', () => {
    const [q] = parseNationalBank(national);
    expect(q).toMatchObject({ id: 'BNQ-P1-M1-1', category: 'Legislação', correct: 0 });
    expect(q?.a).toEqual(['Parada obrigatória', 'Siga', 'Dê preferência', 'Proibido estacionar']);
    expect(q?.image).toMatch(/^data:image\/svg\+xml/);
  });

  it.each([
    ['ID fora do padrão', { questions: [{ ...national.questions[0], id: 'X-1' }] }],
    ['menos de 3 erradas', { questions: [{ ...national.questions[0], wrongAnswers: ['a'] }] }],
    ['IDs repetidos', { questions: [national.questions[0], national.questions[0]] }],
    ['sem questões', { questions: [] }]
  ])('recusa %s', (_name, data) => {
    expect(() => parseNationalBank(data)).toThrow(NationalBankError);
  });
});

describe('montagem do simulado', () => {
  const bank = BUILT_IN_BANK;

  it('embaralha sem perder nem repetir itens', () => {
    const items = [1, 2, 3, 4, 5];
    const shuffled = shuffle(items);
    expect([...shuffled].sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5]);
  });

  it('filtra por assunto, ilustradas e tamanho', () => {
    const quiz = buildQuiz(bank, {
      category: 'Sinalização',
      mode: 'illustrated',
      size: 5,
      missed: new Set()
    });
    expect(quiz).toHaveLength(5);
    for (const q of quiz) {
      expect(q.category).toBe('Sinalização');
      expect(q.image).toBeTruthy();
    }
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
        cnhMistakeIds: [1, 101]
      }
    ];
    const quiz = buildQuiz(bank, {
      category: 'all',
      mode: 'mistakes',
      size: 30,
      missed: missedQuestionIds(records)
    });
    expect(quiz.map(q => q.id).sort()).toEqual([1, 101]);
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
