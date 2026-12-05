import { expect, it } from 'vitest';
import { ticksFor } from './benchRoutes';
import { createComparison } from './comparison';

it('completes all three vertical activities with the same landings and timings in both comparisons', () => {
  const run = createComparison('baseline', 0, 'vertical');
  const frame = { actors: 0, blocks: 0, carts: 0, cells: 0 };
  for (let index = 0; run.active && index <= ticksFor('vertical') * 2; index++) {
    run.step();
    run.recordFrame(index * 1000 / 60, frame);
  }
  const report = run.report();
  expect(report.status).toBe('complete');
  expect(report.rows.map(({ view, activities }) => ({ view, activities }))).toEqual([
    { view: 'perspective', activities: 3 },
    { view: 'overhead', activities: 3 },
  ]);
  const [perspective, overhead] = report.rows;
  expect(perspective.vertical).toEqual(overhead.vertical);
  expect(perspective.vertical?.activityTicks.every((time) => time !== null && time > 0)).toBe(true);
  expect(perspective.vertical?.maximumY).toBeGreaterThan(57);
  expect(perspective.vertical?.landings).toEqual(expect.arrayContaining([
    expect.objectContaining({ y: 5.4 }),
    expect.objectContaining({ y: 10.8 }),
    expect.objectContaining({ y: 50 }),
    expect.objectContaining({ y: 58 }),
  ]));
});
