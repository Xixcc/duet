import { expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { LEVEL_COUNT, levelSpec } from '../src/core/worlds';
import { play } from './helpers';

it('levels forgive a late thumb', () => {
  const rng = new Rng(5);
  let won = 0;
  for (let i = 0; i < LEVEL_COUNT; i++) if (play(levelSpec(i), { sloppy: () => rng.range(0, 0.1) }).won) won++;
  expect(won).toBeGreaterThan(LEVEL_COUNT * 0.85);
});
