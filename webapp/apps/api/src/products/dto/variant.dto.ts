import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { MAX_PRICE, PRODUCT_LIMITS, maxLengthMessage } from '../product-limits.js';

export class CreateVariantDto {
  @IsOptional()
  @IsString()
  @MaxLength(PRODUCT_LIMITS.variant, { message: maxLengthMessage('Cor', PRODUCT_LIMITS.variant) })
  color?: string;

  @IsOptional()
  @IsString()
  @MaxLength(PRODUCT_LIMITS.variant, { message: maxLengthMessage('Armazenamento', PRODUCT_LIMITS.variant) })
  storage?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Preço da variante: informe um valor válido.' })
  @Min(0, { message: 'Preço da variante: informe um valor válido.' })
  @Max(MAX_PRICE, { message: 'Preço da variante: informe um valor válido.' })
  priceOverride?: number;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  ordering?: number;
}

export class UpdateVariantDto extends CreateVariantDto {}
