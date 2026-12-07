/** Pure helpers for the visit statistics shown on the admin dashboard. */

/** Brazil (São Paulo) is UTC-3 all year since 2019; events are stored in UTC. */
export const BR_OFFSET_HOURS = 3;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Calendar day in Brazil, as YYYY-MM-DD. */
export function brDay(instant: Date): string {
  return new Date(instant.getTime() - BR_OFFSET_HOURS * HOUR).toISOString().slice(0, 10);
}

/**
 * The last `days` Brazilian calendar days (today included) and the same-sized
 * period right before, for comparison.
 */
export function rangeFor(days: number, now: Date) {
  const todayStart = Date.parse(`${brDay(now)}T00:00:00Z`) + BR_OFFSET_HOURS * HOUR;
  const from = new Date(todayStart - (days - 1) * DAY);
  const previousFrom = new Date(from.getTime() - days * DAY);
  const dayKeys = Array.from({ length: days }, (_, i) => brDay(new Date(from.getTime() + i * DAY)));
  return { from, previousFrom, dayKeys };
}

/** One entry per day, zero where nothing happened. */
export function fillDaily(dayKeys: string[], rows: { day: string; views: number }[]) {
  const byDay = new Map(rows.map((r) => [r.day, r.views]));
  return dayKeys.map((date) => ({ date, views: byDay.get(date) ?? 0 }));
}

const BOT_PATTERN = /bot|crawl|spider|slurp|facebookexternalhit|preview|lighthouse|headless|pingdom|uptime|monitor|curl|wget|python|axios|node-fetch|undici/i;

export function isBot(userAgent: string | undefined): boolean {
  return !userAgent || BOT_PATTERN.test(userAgent);
}

export function normalizePath(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
}

const STATIC_LABELS: Record<string, string> = {
  '/': 'Início',
  '/produtos': 'Produtos',
  '/ofertas': 'Ofertas',
  '/seminovos': 'Seminovos',
  '/reparos': 'Assistência técnica',
  '/montagem-de-pc': 'Montagem de PC',
  '/sobre': 'Sobre',
  '/contato': 'Contato',
};

/** Friendly name of a storefront path; product/category names come from the catalogue. */
export function pageLabel(path: string, products: Map<string, string>, categories: Map<string, string>): string {
  if (STATIC_LABELS[path]) return STATIC_LABELS[path];
  const [, section, slug] = path.split('/');
  if (section === 'produto' && slug) return `Produto: ${products.get(slug) ?? slug}`;
  if (section === 'categoria' && slug) return `Categoria: ${categories.get(slug) ?? slug}`;
  return path;
}

export function slugsIn(paths: string[], section: 'produto' | 'categoria'): string[] {
  return paths.flatMap((p) => {
    const [, first, slug] = p.split('/');
    return first === section && slug ? [slug] : [];
  });
}
