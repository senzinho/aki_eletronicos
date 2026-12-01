import { delta, foldPages, formatDay, formatDayLong, share, yTicks } from './traffic';

describe('yTicks', () => {
  it.each([
    [0, [0, 1, 2, 3, 4]],
    [4, [0, 1, 2, 3, 4]],
    [7, [0, 2, 4, 6, 8]],
    [37, [0, 10, 20, 30, 40]],
    [90, [0, 25, 50, 75, 100]],
    [1234, [0, 500, 1000, 1500, 2000]],
  ])('max %i → %o', (max, ticks) => {
    expect(yTicks(max)).toEqual(ticks);
  });
});

describe('delta', () => {
  it('compares with the previous period', () => {
    expect(delta(150, 100)).toEqual({ direction: 'up', percent: 50 });
    expect(delta(50, 100)).toEqual({ direction: 'down', percent: -50 });
    expect(delta(3, 0)).toEqual({ direction: 'up', percent: null });
    expect(delta(0, 0)).toEqual({ direction: 'flat', percent: null });
  });
});

describe('labels', () => {
  it('formats days and shares', () => {
    expect(formatDay('2026-12-01')).toBe('01/12');
    expect(formatDayLong('2026-12-01')).toMatch(/ter.*1 de dez/);
    expect(share(1, 3)).toBe(33);
    expect(share(1, 0)).toBe(0);
  });
});

describe('foldPages', () => {
  const pages = Array.from({ length: 11 }, (_, i) => ({ path: `/p${i}`, label: `P${i}`, views: 20 - i, previous: 1 }));

  it('folds the tail into one row', () => {
    const rows = foldPages(pages, 8);
    expect(rows).toHaveLength(9);
    expect(rows[8]).toEqual({ path: '__outras__', label: 'Outras 3 páginas', views: 12 + 11 + 10, previous: 3 });
  });

  it('does not fold a single leftover page', () => {
    expect(foldPages(pages.slice(0, 9), 8)).toHaveLength(9);
  });
});
