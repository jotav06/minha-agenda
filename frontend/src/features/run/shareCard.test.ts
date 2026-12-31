import { describe, expect, it } from 'vitest';
import { fitProjection } from './shareCard';

describe('imagem da corrida', () => {
  it('escolhe o maior zoom em que o trajeto cabe e o centraliza', () => {
    const lap = fitProjection([
      [-23.585, -46.66],
      [-23.59, -46.65]
    ]);
    expect(lap?.z).toBe(16);
    const long = fitProjection([
      [-23.5, -46.7],
      [-23.7, -46.5]
    ]);
    expect(long?.z).toBeLessThan(13);
    expect(fitProjection([[-23.5, -46.7]])).toBeNull();
  });
});
