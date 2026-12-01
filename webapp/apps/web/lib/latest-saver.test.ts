import { LatestSaver } from './latest-saver';

/** A save function whose requests the test resolves by hand. */
function controlled() {
  const calls: { value: string; resolve: () => void; reject: (e: unknown) => void }[] = [];
  const save = vi.fn((value: string) => new Promise<void>((resolve, reject) => calls.push({ value, resolve, reject })));
  return { save, calls };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('LatestSaver', () => {
  it('sends one request at a time and only the newest waiting value', async () => {
    const { save, calls } = controlled();
    const saved: string[] = [];
    const idle = vi.fn();
    const saver = new LatestSaver(save, { saved: (v) => saved.push(v), idle });

    const done = saver.push('A');
    saver.push('B');
    saver.push('C'); // replaces B before it is ever sent
    expect(save).toHaveBeenCalledTimes(1);

    calls[0].resolve();
    await tick();
    expect(calls.map((c) => c.value)).toEqual(['A', 'C']);
    calls[1].resolve();
    await done;

    expect(saved).toEqual(['A', 'C']);
    expect(idle).toHaveBeenCalledTimes(1);
  });

  it('stops and reports on failure, dropping the queued value', async () => {
    const { save, calls } = controlled();
    const failed = vi.fn();
    const idle = vi.fn();
    const saver = new LatestSaver(save, { failed, idle });

    const done = saver.push('A');
    saver.push('B');
    calls[0].reject(new Error('offline'));
    await done;

    expect(failed).toHaveBeenCalledWith(new Error('offline'));
    expect(save).toHaveBeenCalledTimes(1);
    expect(idle).not.toHaveBeenCalled();
  });

  it('works again after a failure', async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(undefined);
    const saved = vi.fn();
    const saver = new LatestSaver<string>(save, { saved });
    await saver.push('A');
    await saver.push('B');
    expect(saved).toHaveBeenCalledWith('B');
  });
});
