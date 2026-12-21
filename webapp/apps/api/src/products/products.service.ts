import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { slugify } from '../common/slugify.util.js';
import { isSameIdSet, orderingForNewItem } from './ordering.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { QueryProductDto } from './dto/query-product.dto.js';
import { CreateVariantDto, UpdateVariantDto } from './dto/variant.dto.js';

const PUBLIC_INCLUDE = {
  brand: true,
  category: true,
  images: { orderBy: [{ ordering: 'asc' as const }, { id: 'asc' as const }] },
};

/** Columns the storefront must not receive. */
const PUBLIC_OMIT = { stock: true, sku: true } as const;

/** Last automatic SKU number given out; kept so a deleted product's code isn't reused. */
const SKU_COUNTER_KEY = 'sku_ultimo';

const formatSku = (n: number) => String(n).padStart(3, '0');

/** The manual order set by drag and drop; newest first breaks ties. */
const MANUAL_ORDER: Prisma.ProductOrderByWithRelationInput[] = [{ ordering: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }];

/** Columns that can't be NULL: a `null` sent for them means "leave as is". */
const NOT_NULLABLE = ['name', 'priceTo', 'status', 'isFeatured', 'isSeminovo', 'installmentInterestFree'] as const;

const STALE_LIST_MESSAGE = 'A lista mudou desde que a página foi aberta. Recarregue e tente de novo.';

/** A brand/category id that doesn't exist is the user's mistake, not a server error. */
function asBadRequest(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
    throw new BadRequestException('Marca ou categoria não encontrada. Recarregue a página.');
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    throw new ConflictException('Outro produto foi salvo ao mesmo tempo. Tente salvar de novo.');
  }
  throw err;
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findPublic(query: QueryProductDto) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 12, 48);

    const where: Prisma.ProductWhereInput = {
      status: 'published',
      // New and pre-owned items never share a listing.
      isSeminovo: query.seminovo === true,
      ...(query.category ? { category: { slug: query.category } } : {}),
      ...(query.brand ? { brand: { slug: query.brand } } : {}),
      ...(query.featured ? { isFeatured: true } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search } },
              { subtitle: { contains: query.search } },
              { description: { contains: query.search } },
            ],
          }
        : {}),
      ...(query.minPrice !== undefined || query.maxPrice !== undefined
        ? {
            priceTo: {
              ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
              ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
            },
          }
        : {}),
      ...(query.onSale ? { priceFrom: { not: null } } : {}),
    };

    const orderBy: Prisma.ProductOrderByWithRelationInput[] =
      query.sort === 'price_asc'
        ? [{ priceTo: 'asc' }]
        : query.sort === 'price_desc'
          ? [{ priceTo: 'desc' }]
          : query.sort === 'name'
            ? [{ name: 'asc' }]
            : MANUAL_ORDER;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: PUBLIC_INCLUDE,
        omit: PUBLIC_OMIT,
      }),
      this.prisma.product.count({ where }),
    ]);

    return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
  }

  async findBySlug(slug: string) {
    const product = await this.prisma.product.findFirst({
      where: { slug, status: 'published' },
      omit: PUBLIC_OMIT,
      include: {
        ...PUBLIC_INCLUDE,
        variants: { orderBy: { ordering: 'asc' } },
      },
    });
    if (!product) throw new NotFoundException('Produto não encontrado.');

    const related = await this.prisma.product.findMany({
      where: {
        status: 'published',
        id: { not: product.id },
        isSeminovo: product.isSeminovo,
        // The pre-owned stock is small: suggest any of it, not only the same brand or category.
        ...(product.isSeminovo
          ? {}
          : {
              OR: [
                product.brandId ? { brandId: product.brandId } : undefined,
                product.categoryId ? { categoryId: product.categoryId } : undefined,
              ].filter(Boolean) as Prisma.ProductWhereInput[],
            }),
      },
      include: PUBLIC_INCLUDE,
      omit: PUBLIC_OMIT,
      orderBy: MANUAL_ORDER,
      take: 4,
    });

    return { product, related };
  }

  findAllAdmin() {
    return this.prisma.product.findMany({
      orderBy: MANUAL_ORDER,
      include: PUBLIC_INCLUDE,
    });
  }

  async findOneAdmin(id: number) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        ...PUBLIC_INCLUDE,
        variants: { orderBy: [{ ordering: 'asc' }, { id: 'asc' }] },
      },
    });
    if (!product) throw new NotFoundException('Produto não encontrado.');
    return product;
  }

  private async uniqueSlug(name: string, ignoreId?: number): Promise<string> {
    const base = slugify(name) || 'produto';
    let slug = base;
    let suffix = 1;
    while (
      await this.prisma.product.findFirst({
        where: { slug, ...(ignoreId ? { id: { not: ignoreId } } : {}) },
      })
    ) {
      suffix += 1;
      slug = `${base}-${suffix}`;
    }
    return slug;
  }

  private async assertSkuFree(sku: string, ignoreId?: number) {
    const other = await this.prisma.product.findFirst({
      where: { sku, ...(ignoreId ? { id: { not: ignoreId } } : {}) },
      select: { name: true },
    });
    if (other) throw new BadRequestException(`SKU “${sku}” já é usado por “${other.name}”.`);
  }

  /** The next sequential number that no product is using. */
  private async nextSkuNumber(): Promise<number> {
    const counter = await this.prisma.siteSetting.findUnique({ where: { settingKey: SKU_COUNTER_KEY } });
    let n = Number(counter?.settingValue) || 0;
    do n += 1;
    while (await this.prisma.product.findFirst({ where: { sku: formatSku(n) }, select: { id: true } }));
    return n;
  }

  private async saveSkuCounter(n: number) {
    await this.prisma.siteSetting.upsert({
      where: { settingKey: SKU_COUNTER_KEY },
      update: { settingValue: String(n) },
      create: { settingKey: SKU_COUNTER_KEY, settingValue: String(n) },
    });
  }

  private async requireProduct(id: number) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Produto não encontrado.');
    return existing;
  }

  async create(dto: CreateProductDto) {
    const slug = await this.uniqueSlug(dto.name);
    const { _min } = await this.prisma.product.aggregate({ _min: { ordering: true } });
    const typed = dto.sku?.trim();
    if (typed) await this.assertSkuFree(typed);
    const generated = typed ? undefined : await this.nextSkuNumber();
    const sku = typed || formatSku(generated!);
    try {
      const created = await this.prisma.product.create({
        data: { ...dto, sku, slug, ordering: orderingForNewItem(_min.ordering) } as Prisma.ProductUncheckedCreateInput,
      });
      if (generated) await this.saveSkuCounter(generated);
      return created;
    } catch (err) {
      asBadRequest(err);
    }
  }

  async update(id: number, dto: UpdateProductDto) {
    const existing = await this.requireProduct(id);

    const data: Record<string, unknown> = { ...dto };
    delete data.ordering; // only PUT /products/order changes the order
    for (const key of NOT_NULLABLE) {
      if (data[key] === null) delete data[key];
    }
    if (dto.name && dto.name !== existing.name) {
      data.slug = await this.uniqueSlug(dto.name, id);
    }
    // An empty SKU keeps the current one; a product without any gets the next number.
    const typed = dto.sku?.trim();
    let generated: number | undefined;
    delete data.sku;
    if (typed) {
      if (typed !== existing.sku) await this.assertSkuFree(typed, id);
      data.sku = typed;
    } else if (!existing.sku) {
      generated = await this.nextSkuNumber();
      data.sku = formatSku(generated);
    }
    try {
      const updated = await this.prisma.product.update({ where: { id }, data });
      if (generated) await this.saveSkuCounter(generated);
      return updated;
    } catch (err) {
      asBadRequest(err);
    }
  }

  /** Saves a drag-and-drop order: `ids` must list every product exactly once. */
  async reorder(ids: number[]) {
    const existing = await this.prisma.product.findMany({ select: { id: true } });
    if (!isSameIdSet(ids, existing.map((p) => p.id))) throw new ConflictException(STALE_LIST_MESSAGE);

    await this.prisma.$transaction(
      ids.map((id, index) => this.prisma.product.update({ where: { id }, data: { ordering: index + 1 } })),
    );
    return { ok: true };
  }

  async remove(id: number) {
    await this.requireProduct(id);
    await this.prisma.product.delete({ where: { id } });
    return { ok: true };
  }

  async updateMainImage(id: number, path: string) {
    await this.requireProduct(id);
    return this.prisma.product.update({ where: { id }, data: { mainImage: path } });
  }

  /** Removes the cover; the first gallery photo (if any) takes its place. */
  async removeMainImage(id: number) {
    await this.requireProduct(id);
    const next = await this.prisma.productImage.findFirst({
      where: { productId: id },
      orderBy: [{ ordering: 'asc' }, { id: 'asc' }],
    });
    await this.prisma.$transaction([
      this.prisma.product.update({ where: { id }, data: { mainImage: next?.image ?? null } }),
      ...(next ? [this.prisma.productImage.delete({ where: { id: next.id } })] : []),
    ]);
    return { ok: true };
  }

  async addImage(productId: number, path: string) {
    await this.requireProduct(productId);
    const { _max } = await this.prisma.productImage.aggregate({ where: { productId }, _max: { ordering: true } });
    return this.prisma.productImage.create({
      data: { productId, image: path, ordering: (_max.ordering ?? -1) + 1 },
    });
  }

  async reorderImages(productId: number, ids: number[]) {
    await this.requireProduct(productId);
    const existing = await this.prisma.productImage.findMany({ where: { productId }, select: { id: true } });
    if (!isSameIdSet(ids, existing.map((i) => i.id))) throw new ConflictException(STALE_LIST_MESSAGE);

    await this.prisma.$transaction(
      ids.map((id, index) => this.prisma.productImage.update({ where: { id }, data: { ordering: index } })),
    );
    return { ok: true };
  }

  /** Makes a gallery photo the cover; the previous cover takes its place in the gallery. */
  async setCover(productId: number, imageId: number) {
    const product = await this.requireProduct(productId);
    const image = await this.prisma.productImage.findFirst({ where: { id: imageId, productId } });
    if (!image) throw new NotFoundException('Imagem não encontrada.');

    await this.prisma.$transaction([
      this.prisma.product.update({ where: { id: productId }, data: { mainImage: image.image } }),
      product.mainImage
        ? this.prisma.productImage.update({ where: { id: imageId }, data: { image: product.mainImage } })
        : this.prisma.productImage.delete({ where: { id: imageId } }),
    ]);
    return { ok: true };
  }

  async removeImage(imageId: number) {
    const existing = await this.prisma.productImage.findUnique({ where: { id: imageId } });
    if (!existing) throw new NotFoundException('Imagem não encontrada.');
    await this.prisma.productImage.delete({ where: { id: imageId } });
    return { ok: true };
  }

  async addVariant(productId: number, dto: CreateVariantDto) {
    await this.requireProduct(productId);
    return this.prisma.productVariant.create({ data: { ...dto, productId } });
  }

  async updateVariant(variantId: number, dto: UpdateVariantDto) {
    const existing = await this.prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!existing) throw new NotFoundException('Variante não encontrada.');
    return this.prisma.productVariant.update({ where: { id: variantId }, data: dto });
  }

  async removeVariant(variantId: number) {
    const existing = await this.prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!existing) throw new NotFoundException('Variante não encontrada.');
    await this.prisma.productVariant.delete({ where: { id: variantId } });
    return { ok: true };
  }
}
