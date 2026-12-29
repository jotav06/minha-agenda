import { describe, expect, it } from 'vitest';
import { DEMO_DB_NAME, isDemoSearch } from '../../app/demo';
import { AgendaDatabase } from '../../db/database';
import { RECORD_TYPES, type EventRecord } from '../../db/types';
import { addDays, weekStart, parseISODate } from '../../lib/dates';
import { weeklyCounts } from '../../lib/stats';
import { SIMULATION_PREFIX, statsByCategory } from '../cnh/questions';
import { dueCards } from '../tools/flashcards';
import { buildDemoData, DEMO_SIMULATION_PREFIX } from './demoData';
import { ensureDemoData, seedDemo } from './seed';

const NOW = '2026-12-31'; // quinta-feira

describe('modo demonstração', () => {
  it('liga só com ?demo na URL', () => {
    expect(isDemoSearch('?demo')).toBe(true);
    expect(isDemoSearch('?x=1&demo=1')).toBe(true);
    expect(isDemoSearch('')).toBe(false);
    expect(isDemoSearch('?demonstracao')).toBe(false);
  });

  it('gera os mesmos dados para a mesma data, com ids únicos', () => {
    const data = buildDemoData(NOW);
    expect(buildDemoData(NOW)).toEqual(data);
    const ids = data.records.map(r => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('preenche todos os tipos de registro', () => {
    const types = new Set(buildDemoData(NOW).records.map(r => r.type));
    expect([...types].sort()).toEqual([...RECORD_TYPES].sort());
  });

  it('dá o que mostrar na semana atual, nos simulados e nas revisões', () => {
    const { records } = buildDemoData(NOW);
    const counts = weeklyCounts(records, weekStart(parseISODate(NOW)));
    expect(counts.workouts).toBeGreaterThan(0);
    expect(counts.english).toBeGreaterThan(0);
    expect(counts.tasks).toBeGreaterThan(0);
    expect(statsByCategory(records)).toHaveLength(5);
    expect(
      dueCards(
        records.filter(r => r.type === 'flashcard'),
        NOW
      ).length
    ).toBeGreaterThan(0);
  });

  it('não registra treinos nem estudos no futuro', () => {
    const { records } = buildDemoData(NOW);
    for (const r of records) {
      if (r.type === 'workout' || r.type === 'study' || r.type === 'physical' || r.type === 'task')
        expect(r.date <= NOW).toBe(true);
    }
    expect(records.some(r => r.type === 'event' && r.date > addDays(NOW, 1))).toBe(true);
  });

  it('usa o mesmo prefixo de simulado da CNH', () => {
    expect(DEMO_SIMULATION_PREFIX).toBe(SIMULATION_PREFIX);
  });

  it('recusa apagar um banco que não seja o de demonstração', async () => {
    const real = new AgendaDatabase('teste-dados-reais');
    const mine: EventRecord = {
      id: 'meu',
      type: 'event',
      date: NOW,
      title: 'Real',
      category: 'Outro'
    };
    await real.records.put(mine);
    await expect(seedDemo(real, NOW)).rejects.toThrow('demonstração');
    expect(await real.records.count()).toBe(1);
    real.close();
  });

  it('grava os dados uma vez por visita e mantém as mudanças do visitante', async () => {
    sessionStorage.clear();
    const demo = new AgendaDatabase(DEMO_DB_NAME);
    await ensureDemoData(demo, NOW);
    const total = await demo.records.count();
    expect(total).toBe(buildDemoData(NOW).records.length);
    expect(await demo.settings.get('goals')).toBeDefined();

    await demo.records.delete('demo-evento-0');
    await ensureDemoData(demo, NOW);
    expect(await demo.records.count()).toBe(total - 1);

    await seedDemo(demo, NOW);
    expect(await demo.records.count()).toBe(total);
    demo.close();
  });
});
