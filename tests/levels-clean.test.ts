import { expect, it } from 'vitest';
import { LEVEL_COUNT, levelSpec } from '../src/core/worlds';
import { Sim } from '../src/core/sim';
import { play } from './helpers';

it('all levels can be finished without losing a light', () => {
  const failed: number[] = [];
  for (let i = 0; i < LEVEL_COUNT; i++) {
    const s = play(levelSpec(i));
    if (!s.won || s.stats.losses > 0) failed.push(i);
  }
  expect(failed).toEqual([]);
});

it('levels have enough pollen for the pollen star', () => {
  for (let i = 0; i < LEVEL_COUNT; i++) {
    const s = new Sim(levelSpec(i));
    s.course.ensure(Infinity);
    expect(s.totalPollen(), `level ${i}`).toBeGreaterThanOrEqual(6);
  }
});
