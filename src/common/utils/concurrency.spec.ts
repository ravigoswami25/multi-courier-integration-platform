import { runWithConcurrency } from './concurrency';

describe('runWithConcurrency', () => {
  it('runs all tasks with concurrency limit', async () => {
    const order: number[] = [];
    const tasks = [1, 2, 3, 4, 5].map((n) => async () => {
      order.push(n);
      return n * 2;
    });

    const results = await runWithConcurrency(tasks, 2);

    expect(results).toHaveLength(5);
    expect(results.every((r) => r.status === 'fulfilled')).toBe(true);
    expect(order).toHaveLength(5);
  });
});
