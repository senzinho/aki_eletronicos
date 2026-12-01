import { Type } from 'class-transformer';
import { IsIn, IsOptional } from 'class-validator';

export const SUMMARY_PERIODS = [7, 30, 90] as const;

export class SummaryQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsIn(SUMMARY_PERIODS, { message: 'Período inválido: use 7, 30 ou 90 dias.' })
  days?: number;
}
