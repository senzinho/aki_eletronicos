import { brDay, fillDaily, isBot, normalizePath, pageLabel, rangeFor, slugsIn } from './traffic.js';

describe('days in Brazil', () => {
  it('keeps late-evening visits on the same Brazilian day', () => {
    expect(brDay(new Date('2026-12-02T02:30:00Z'))).toBe('2026-12-01'); // 23:30 in São Paulo
    expect(brDay(new Date('2026-12-02T03:00:00Z'))).toBe('2026-12-02');
  });

  it('builds the last N days, today included, plus the period before', () => {
    const { from, previousFrom, dayKeys } = rangeFor(7, new Date('2026-12-02T01:00:00Z'));
    expect(dayKeys).toEqual(['2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01']);
    expect(from.toISOString()).toBe('2026-11-25T03:00:00.000Z');
    expect(previousFrom.toISOString()).toBe('2026-11-18T03:00:00.000Z');
  });

  it('fills days without visits with zero', () => {
    expect(fillDaily(['2026-12-01', '2026-12-02'], [{ day: '2026-12-02', views: 4 }])).toEqual([
      { date: '2026-12-01', views: 0 },
      { date: '2026-12-02', views: 4 },
    ]);
  });
});

describe('isBot', () => {
  it.each([
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 HeadlessChrome/140.0',
    'curl/8.5.0',
    'facebookexternalhit/1.1',
    undefined,
  ])('ignores %s', (ua) => {
    expect(isBot(ua)).toBe(true);
  });

  it.each([
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  ])('counts %s', (ua) => {
    expect(isBot(ua)).toBe(false);
  });
});

describe('page names', () => {
  const products = new Map([['relogio-x', 'Relógio X']]);
  const categories = new Map([['smartwatch', 'Smartwatch']]);

  it.each([
    ['/', 'Início'],
    ['/reparos', 'Assistência técnica'],
    ['/produto/relogio-x', 'Produto: Relógio X'],
    ['/produto/sumiu', 'Produto: sumiu'],
    ['/categoria/smartwatch', 'Categoria: Smartwatch'],
    ['/outra', '/outra'],
  ])('%s → %s', (path, label) => {
    expect(pageLabel(path, products, categories)).toBe(label);
  });

  it('normalizes trailing slashes and extracts slugs', () => {
    expect(normalizePath('/sobre/')).toBe('/sobre');
    expect(normalizePath('/')).toBe('/');
    expect(slugsIn(['/produto/a', '/categoria/b', '/produtos'], 'produto')).toEqual(['a']);
  });
});
