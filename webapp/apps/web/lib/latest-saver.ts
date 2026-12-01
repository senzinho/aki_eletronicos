/**
 * Saves a value that changes quickly (e.g. a dragged order) without races:
 * one request at a time, and only the most recent value waits in line, so an
 * older save can never overwrite a newer one.
 */
export class LatestSaver<T> {
  private pending: { value: T } | null = null;
  private running: Promise<void> | null = null;

  constructor(
    private readonly save: (value: T) => Promise<unknown>,
    private readonly events: {
      saved?: (value: T) => void;
      failed?: (error: unknown) => void;
      idle?: () => void;
    } = {},
  ) {}

  push(value: T): Promise<void> {
    this.pending = { value };
    this.running ??= this.drain().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async drain() {
    while (this.pending) {
      const { value } = this.pending;
      this.pending = null;
      try {
        await this.save(value);
        this.events.saved?.(value);
      } catch (error) {
        this.pending = null; // later moves were based on a state that didn't stick
        this.events.failed?.(error);
        return;
      }
    }
    this.events.idle?.();
  }
}
