import { settlesWithin } from './settles-within';

describe('settlesWithin', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('is true when the promise resolves in time', async () => {
    await expect(settlesWithin(Promise.resolve('ok'), 1000)).resolves.toBe(true);
  });

  it('is false when the promise takes longer', async () => {
    const result = settlesWithin(new Promise(() => undefined), 1000);
    await vi.advanceTimersByTimeAsync(1000);

    await expect(result).resolves.toBe(false);
  });

  it('is false when the promise fails', async () => {
    await expect(settlesWithin(Promise.reject(new Error('x')), 1000)).resolves.toBe(false);
  });
});
