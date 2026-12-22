import { expect, it } from 'vitest';
import { Pacer } from '../src/render/pacer';

const run = (p: Pacer, cost: (q: number) => number, frames = 1200) => {
  for (let i = 0; i < frames; i++) p.frame(cost(p.quality));
  return p.quality;
};

it('leaves a fast phone alone', () => expect(run(new Pacer(), () => 16.7)).toBe(0));
it('lightens the picture until a slow phone keeps up', () => {
  expect(run(new Pacer(), (q) => [30, 18, 12][q])).toBe(1);
  expect(run(new Pacer(), (q) => [50, 32, 18][q])).toBe(2);
});
it('restores the picture when a 30 fps cap is the real cause', () => expect(run(new Pacer(), () => 33.3)).toBe(0));
it('ignores scattered hitches', () => {
  let i = 0;
  expect(run(new Pacer(), () => (i++ % 15 === 0 ? 120 : 16.7))).toBe(0);
});
