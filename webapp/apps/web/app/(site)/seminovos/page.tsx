import type { Metadata } from 'next';
import Image from 'next/image';
import clsx from 'clsx';
import { HeroWhatsAppButton } from '../../../components/site/HeroWhatsAppButton';
import { ProductFilters } from '../../../components/site/ProductFilters';
import { ProductResults } from '../../../components/site/ProductResults';
import { buttonStyles } from '../../../components/ui/button-styles';
import { brands, categories, products, settings } from '../../../lib/api';
import { assetUrl } from '../../../lib/asset-url';
import { parseProductQuery, type SearchParams } from '../../../lib/parse-product-query';
import { seminovosContent } from '../../../lib/seminovos';

export async function generateMetadata(): Promise<Metadata> {
  const { titulo, introducao, imagem } = seminovosContent(await settings.get().catch(() => ({})));
  const image = assetUrl(imagem);
  return {
    title: 'Seminovos',
    description: introducao,
    alternates: { canonical: '/seminovos' },
    openGraph: { title: titulo, description: introducao, images: image ? [image] : undefined },
  };
}

export default async function SeminovosPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const query = parseProductQuery(sp, { seminovo: true });

  const [result, categoryList, brandList, s] = await Promise.all([
    products.list(query),
    categories.list(),
    brands.list(),
    settings.get(),
  ]);

  const { titulo, introducao, imagem } = seminovosContent(s);
  const image = assetUrl(imagem);
  const whatsappNumber = s.whatsapp || '5541998132536';

  const hasActiveFilters = Boolean(
    query.search || query.category || query.brand || query.minPrice || query.maxPrice || query.onSale,
  );

  function buildPageHref(page: number) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(sp)) {
      if (key !== 'page' && typeof value === 'string' && value) params.set(key, value);
    }
    params.set('page', String(page));
    return `/seminovos?${params.toString()}#vitrine`;
  }

  return (
    <>
      <section className="relative overflow-hidden border-b border-border">
        <div className="animate-aurora pointer-events-none absolute -top-1/3 left-1/4 h-[70%] w-[60%] rounded-full bg-aki-green-500/20 blur-[90px]" />
        <div
          className={clsx(
            'relative mx-auto grid max-w-[1200px] items-center gap-10 px-4 py-16 sm:px-6 sm:py-24',
            image && 'lg:grid-cols-2',
          )}
        >
          <div className="flex min-w-0 flex-col gap-6">
            <p className="animate-hero-in text-xs font-semibold uppercase tracking-[0.18em] text-aki-green-400">
              Aki Eletrônicos · Seminovos
            </p>
            <h1
              className="animate-hero-in max-w-2xl break-words font-heading text-4xl font-extrabold leading-[1.05] tracking-[-0.04em] text-text sm:text-5xl lg:text-6xl"
              style={{ animationDelay: '80ms' }}
            >
              {titulo}
            </h1>
            <p
              className="animate-hero-in max-w-xl whitespace-pre-line text-base leading-relaxed text-text-muted sm:text-lg"
              style={{ animationDelay: '180ms' }}
            >
              {introducao}
            </p>
            <div className="animate-hero-cta mt-2 flex flex-wrap gap-3" style={{ animationDelay: '360ms' }}>
              <a href="#vitrine" className={buttonStyles('primary', 'lg')}>
                Ver seminovos
              </a>
              <HeroWhatsAppButton
                whatsappNumber={whatsappNumber}
                label="Perguntar no WhatsApp"
                message="Olá! Vim pelo site da Aki Eletrônicos e quero saber mais sobre os seminovos."
              />
            </div>
          </div>

          {image && (
            <div className="animate-hero-in relative aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-surface-1">
              <Image src={image} alt="" fill priority className="object-cover" sizes="(min-width: 1024px) 560px, 100vw" />
            </div>
          )}
        </div>
      </section>

      <section id="vitrine" className="mx-auto max-w-[1200px] scroll-mt-24 px-4 py-12 sm:px-6">
        <h2 className="section-title mb-8">Vitrine de seminovos</h2>
        <div className="flex flex-col gap-6 lg:flex-row">
          <ProductFilters categories={categoryList} brands={brandList} anchor="vitrine" />
          <ProductResults
            items={result.items}
            total={result.total}
            page={result.page}
            totalPages={result.totalPages}
            whatsappNumber={whatsappNumber}
            siteUrl={s.app_url || 'http://localhost:3002'}
            hasActiveFilters={hasActiveFilters}
            buildPageHref={buildPageHref}
            emptyState={{
              title: 'Nenhum seminovo disponível no momento',
              text: 'Os seminovos entram aqui assim que chegam na loja. Se procura um modelo específico, pergunte pelo WhatsApp.',
            }}
          />
        </div>
      </section>
    </>
  );
}
