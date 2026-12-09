import { expect, it } from 'vitest';
import { instanceJobs, instanceMukaebs, instanceWork } from './instanceWork';
import { outsideSpring, springBlocked } from './scenery';
import { isLake, springHeightAt } from './terrain';

it('gives eleven independent full-size visitors reachable work and regular output', () => {
  expect(instanceMukaebs).toBe(12);
  const started = instanceWork(0);
  const arrived = instanceWork(1800);
  expect(new Set(instanceJobs.map(({ name }) => name)).size).toBe(11);
  expect(new Set(started.map(({ phase }) => phase)).size).toBeGreaterThan(2);
  expect(arrived.every(actor => actor.completed > 0)).toBe(true);
  expect(new Set(arrived.map(({ job }) => job.site)).size).toBe(5);
  for (let tick = 0; tick < 2000; tick += 7) {
    for (const { job, x, z } of instanceWork(tick)) {
      const y = springHeightAt(x, z);
      const clear = !outsideSpring(x, z, .37) && !isLake(x, z, .28) && !springBlocked({ x, y, z }, .37, 2.66);
      expect(clear, `${job.name} at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(true);
    }
  }
});

it.each([['growers', 'Omar', 'starter trays'], ['reserve', 'Nahla', 'reserve starts']] as const)(
  'routes workers to the completed orchard %s order using clear ground', (order, worker, output) => {
    for (let tick = 0; tick < 1200; tick += 7) {
      const { x, z, job } = instanceWork(tick, order).find(actor => actor.job.name === worker)!;
      const y = springHeightAt(x, z);
      expect(job.output).toBe(output);
      expect(springBlocked({ x, y, z }, .37, 2.66), `${worker} at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(false);
    }
  },
);

it.each([['desk', 'Hadi', 'manifests'], ['market', 'Hadi', 'freight checks'], ['crew', 'Salah', 'crew checks']] as const)(
  'sends the delivered freight to the %s worksite along clear aisles', (order, worker, output) => {
    for (let tick = 0; tick < 1200; tick += 7) {
      const { x, z, job } = instanceWork(tick, 'reserve', order).find(actor => actor.job.name === worker)!;
      const y = springHeightAt(x, z);
      expect(job.output).toBe(output);
      expect(springBlocked({ x, y, z }, .37, 2.66), `${worker} at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(false);
    }
    expect(instanceWork(2400, 'reserve', order).find(actor => actor.job.name === worker)?.completed).toBeGreaterThan(0);
  },
);

it('keeps the caravan approach wide enough for people to travel abreast', () => {
  for (let z = 57; z <= 80; z += .25) {
    for (const x of [-2.65, -1, .77, 2.45]) {
      expect(springBlocked({ x, y: springHeightAt(x, z), z }, .57, 2.66), `caravan approach at ${x}, ${z}`).toBe(false);
    }
  }
});

it.each([['public', 'Wafa', 'watered starter trays'], ['service', 'Rafi', 'clean harness lots']] as const)(
  'schedules the %s allocation after the actual receipt and produces stock on a clear route', (kind, worker, output) => {
    const order = { kind, startedAt: 6200 };
    const find = (tick: number) => instanceWork(tick, 'reserve', 'crew', order).find(actor => actor.job.name === worker)!;
    expect(find(6200)).toMatchObject({ phase: 'gathering', completed: 0, job: { site: 'Spillhouse Landing', output } });
    for (let tick = 6200; tick < 7700; tick += 7) {
      const { x, z } = find(tick);
      expect(springBlocked({ x, y: springHeightAt(x, z), z }, .37, 2.66), `${worker} at ${x}, ${z}`).toBe(false);
    }
    expect(find(7700).completed).toBeGreaterThan(0);
    expect(instanceWork(7700, 'reserve', 'crew', order).find(actor => actor.job.name === 'Salah')?.job.output).toBe('crew checks');
  },
);
