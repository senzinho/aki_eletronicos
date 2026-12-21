import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { MAX_PRICE, PRODUCT_LIMITS, maxLengthMessage } from '../product-limits.js';

export enum ProductStatusDto {
  draft = 'draft',
  published = 'published',
}

const price = (field: string) => ({ message: `${field}: informe um valor válido.` });

export class CreateProductDto {
  @IsString({ message: 'Nome: campo obrigatório.' })
  @MinLength(1, { message: 'Nome: campo obrigatório.' })
  @MaxLength(PRODUCT_LIMITS.name, { message: maxLengthMessage('Nome', PRODUCT_LIMITS.name) })
  name!: string;

  /** Product code. Left empty, the next number (001, 002, …) is assigned. Only the admin sees it. */
  @IsOptional()
  @IsString({ message: 'SKU inválido.' })
  @MaxLength(PRODUCT_LIMITS.sku, { message: maxLengthMessage('SKU', PRODUCT_LIMITS.sku) })
  sku?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(PRODUCT_LIMITS.subtitle, { message: maxLengthMessage('Subtítulo', PRODUCT_LIMITS.subtitle) })
  subtitle?: string | null;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Marca inválida.' })
  brandId?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Categoria inválida.' })
  categoryId?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, price('Preço anterior'))
  @Min(0, price('Preço anterior'))
  @Max(MAX_PRICE, price('Preço anterior'))
  priceFrom?: number | null;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, price('Preço atual'))
  @Min(0, price('Preço atual'))
  @Max(MAX_PRICE, price('Preço atual'))
  priceTo!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, price('Preço no Pix'))
  @Min(0, price('Preço no Pix'))
  @Max(MAX_PRICE, price('Preço no Pix'))
  pricePix?: number | null;

  /** Units on hand; null = not informed. Only the admin sees it. */
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Estoque: informe um número inteiro.' })
  @Min(0, { message: 'Estoque: o mínimo é 0.' })
  @Max(999999, { message: 'Estoque: o máximo é 999999.' })
  stock?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Parcelas: informe um número inteiro.' })
  @Min(1, { message: 'Parcelas: o mínimo é 1.' })
  @Max(18, { message: 'Parcelas: o máximo é 18.' })
  installmentMax?: number | null;

  @IsOptional()
  @IsBoolean()
  installmentInterestFree?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(PRODUCT_LIMITS.installmentNote, {
    message: maxLengthMessage('Observação do parcelamento', PRODUCT_LIMITS.installmentNote),
  })
  installmentNote?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(PRODUCT_LIMITS.badge, { message: maxLengthMessage('Selo', PRODUCT_LIMITS.badge) })
  badge?: string | null;

  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  /** Pre-owned item: listed only on the "Seminovos" page. */
  @IsOptional()
  @IsBoolean()
  isSeminovo?: boolean;

  @IsOptional()
  @IsEnum(ProductStatusDto, { message: 'Status inválido.' })
  status?: ProductStatusDto;

  /**
   * Accepted so older admin tabs don't get a 400, but ignored: the order is
   * managed by drag and drop (PUT /products/order).
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  ordering?: number;

  @IsOptional()
  @IsString()
  @MaxLength(PRODUCT_LIMITS.seoTitle, { message: maxLengthMessage('Título SEO', PRODUCT_LIMITS.seoTitle) })
  seoTitle?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(PRODUCT_LIMITS.seoDescription, {
    message: maxLengthMessage('Descrição SEO', PRODUCT_LIMITS.seoDescription),
  })
  seoDescription?: string | null;
}
