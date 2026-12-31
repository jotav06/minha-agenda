import { describe, expect, it } from 'vitest';
import type { Area } from '../db/types';
import { legacyAreas } from '../lib/areas';
import { bottomItems, visibleTabs } from './modules';

const none = { runs: false, cards: false };
const leitura: Area = {
  id: 'leitura',
  name: 'Leitura',
  icon: 'book',
  measure: 'minutes',
  goal: 60
};
const corrida: Area = { id: 'pedal', name: 'Pedal', icon: 'run', measure: 'km', goal: 40 };

describe('módulos conforme as áreas', () => {
  it('mostra só as abas das áreas escolhidas', () => {
    expect([...visibleTabs([leitura], none)]).toEqual([]);
    expect([...visibleTabs([{ ...leitura, id: 'cnh', name: 'CNH' }], none)]).toEqual([
      'cnh',
      'flashcards'
    ]);
    expect([...visibleTabs([corrida], none)]).toEqual(['corrida']);
  });

  it('quem vem das versões anteriores vê treinos e estudos', () => {
    expect([...visibleTabs(legacyAreas(), none)]).toEqual([
      'treinos',
      'cnh',
      'ingles',
      'faculdade',
      'flashcards'
    ]);
  });

  it('corridas e cartões já registrados mantêm as abas', () => {
    expect([...visibleTabs([], { runs: true, cards: true })]).toEqual(['corrida', 'flashcards']);
  });

  it('a barra do celular tem sempre quatro itens', () => {
    expect(bottomItems([])).toEqual(['inicio', 'agenda', 'progresso', 'mais']);
    expect(bottomItems(['estudar'])).toEqual(['inicio', 'agenda', 'estudar', 'progresso']);
    expect(bottomItems(['treinar', 'estudar'])).toEqual([
      'inicio',
      'treinar',
      'estudar',
      'progresso'
    ]);
  });
});
