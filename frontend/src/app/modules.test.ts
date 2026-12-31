import { describe, expect, it } from 'vitest';
import type { Area } from '../db/types';
import { legacyAreas } from '../lib/areas';
import { bottomItems, moduleOfArea, visibleTabs } from './modules';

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
    expect([...visibleTabs([], none)]).toEqual([]);
    expect([...visibleTabs([{ ...leitura, id: 'cnh', name: 'CNH' }], none)]).toEqual([
      'cnh',
      'flashcards'
    ]);
    expect([...visibleTabs([corrida], none)]).toEqual(['treinos', 'corrida']);
  });

  it('qualquer área entra num módulo', () => {
    const area = (name: string, icon = 'target'): Area => ({
      id: name.toLowerCase(),
      name,
      icon,
      measure: 'minutes',
      goal: 60
    });
    for (const name of ['Natação', 'Academia', 'Muay thai', 'Yoga', 'Futebol', 'Treino de força'])
      expect(moduleOfArea(area(name)), name).toBe('treinar');
    expect(moduleOfArea(area('Halteres', 'dumbbell'))).toBe('treinar');
    for (const name of ['Leitura', 'Espanhol', 'Violão', 'Meditação', 'Absoluto', 'Programação'])
      expect(moduleOfArea(area(name)), name).toBe('estudar');
  });

  it('áreas próprias de estudo abrem o Estudar com o diário', () => {
    expect([...visibleTabs([leitura], none)]).toEqual(['flashcards', 'estudos']);
  });

  it('quem vem das versões anteriores vê treinos e estudos', () => {
    expect([...visibleTabs(legacyAreas(), none)]).toEqual([
      'treinos',
      'corrida',
      'cnh',
      'ingles',
      'faculdade',
      'flashcards'
    ]);
  });

  it('corridas e cartões já registrados mantêm as abas', () => {
    expect([...visibleTabs([], { runs: true, cards: true })]).toEqual([
      'treinos',
      'corrida',
      'flashcards'
    ]);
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
