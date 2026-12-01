import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { TrackEventDto } from './dto/track-event.dto.js';
import { brDay, fillDaily, isBot, normalizePath, pageLabel, rangeFor, slugsIn } from './traffic.js';

export interface TrackContext {
  userAgent?: string;
  /** the visitor is logged into the admin panel */
  isAdmin: boolean;
}

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async track(dto: TrackEventDto, ctx: TrackContext) {
    const page = dto.page ? normalizePath(dto.page) : undefined;
    // Visit counts are about customers: skip robots, the owner's own browsing and the admin itself.
    if (dto.eventType === 'page_view' && (!page || page.startsWith('/admin') || ctx.isAdmin || isBot(ctx.userAgent))) {
      return { ok: true };
    }
    try {
      await this.prisma.analyticsEvent.create({
        data: {
          eventType: dto.eventType,
          productId: dto.productId,
          bannerId: dto.bannerId,
          page,
        },
      });
    } catch (err) {
      // Falha em analytics não deve quebrar a navegação do usuário.
      this.logger.warn(`Falha ao registrar evento de analytics: ${(err as Error).message}`);
    }
    return { ok: true };
  }

  async summary(days: number, now = new Date()) {
    const { from, previousFrom, dayKeys } = rangeFor(days, now);
    const current = { gte: from };
    const previous = { gte: previousFrom, lt: from };

    const countByPage = (createdAt: { gte: Date; lt?: Date }) =>
      this.prisma.analyticsEvent.groupBy({
        by: ['page'],
        where: { eventType: 'page_view', createdAt },
        _count: { _all: true },
      });
    const countWhatsapp = (createdAt: { gte: Date; lt?: Date }) =>
      this.prisma.analyticsEvent.count({ where: { eventType: 'whatsapp_click', createdAt } });

    const [pagesNow, pagesBefore, dailyRows, whatsapp, previousWhatsapp, first] = await Promise.all([
      countByPage(current),
      countByPage(previous),
      this.prisma.$queryRaw<{ day: string; views: bigint }[]>`
        SELECT DATE_FORMAT(DATE_SUB(created_at, INTERVAL 3 HOUR), '%Y-%m-%d') AS day, COUNT(*) AS views
        FROM analytics_events
        WHERE event_type = 'page_view' AND created_at >= ${from}
        GROUP BY day`,
      countWhatsapp(current),
      countWhatsapp(previous),
      this.prisma.analyticsEvent.findFirst({
        where: { eventType: 'page_view' },
        orderBy: { createdAt: 'asc' },
        select: { createdAt: true },
      }),
    ]);

    const views = new Map(pagesNow.filter((r) => r.page).map((r) => [r.page!, r._count._all]));
    const before = new Map(pagesBefore.filter((r) => r.page).map((r) => [r.page!, r._count._all]));
    const paths = [...views.keys()];

    const [products, categories] = await Promise.all([
      this.prisma.product.findMany({ where: { slug: { in: slugsIn(paths, 'produto') } }, select: { slug: true, name: true } }),
      this.prisma.category.findMany({ where: { slug: { in: slugsIn(paths, 'categoria') } }, select: { slug: true, name: true } }),
    ]);
    const productNames = new Map(products.map((p) => [p.slug, p.name]));
    const categoryNames = new Map(categories.map((c) => [c.slug, c.name]));

    const pages = paths
      .map((path) => ({
        path,
        label: pageLabel(path, productNames, categoryNames),
        views: views.get(path)!,
        previous: before.get(path) ?? 0,
      }))
      .sort((a, b) => b.views - a.views || a.label.localeCompare(b.label, 'pt-BR'));

    const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);

    return {
      days,
      from: dayKeys[0],
      to: dayKeys.at(-1)!,
      total: sum(views),
      previousTotal: sum(before),
      whatsapp,
      previousWhatsapp,
      daily: fillDaily(dayKeys, dailyRows.map((r) => ({ day: r.day, views: Number(r.views) }))),
      pages,
      trackingSince: first ? brDay(first.createdAt) : null,
    };
  }
}
