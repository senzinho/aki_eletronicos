import { Body, Controller, Get, HttpCode, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard, ADMIN_TOKEN_COOKIE } from '../auth/jwt-auth.guard.js';
import { AnalyticsService } from './analytics.service.js';
import { TrackEventDto } from './dto/track-event.dto.js';
import { SummaryQueryDto } from './dto/summary-query.dto.js';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly service: AnalyticsService) {}

  @Post('track')
  @HttpCode(200)
  track(@Body() dto: TrackEventDto, @Req() req: Request) {
    return this.service.track(dto, {
      userAgent: req.headers['user-agent'],
      isAdmin: Boolean(req.cookies?.[ADMIN_TOKEN_COOKIE]),
    });
  }

  @Get('summary')
  @UseGuards(JwtAuthGuard)
  summary(@Query() query: SummaryQueryDto) {
    return this.service.summary(query.days ?? 30);
  }
}
