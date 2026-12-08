import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { MessageCircle, ShieldCheck, Smartphone, Star } from 'lucide-react';
import { buttonStyles } from '../../components/ui/button-styles';
import { Card } from '../../components/ui/Card';
import { Reveal } from '../../components/ui/Reveal';
import { ProductCard } from '../../components/site/ProductCard';
import { HeroWhatsAppButton } from '../../components/site/HeroWhatsAppButton';
import { HeroVideo } from '../../components/site/HeroVideo';
import { BrandMarquee, PHONE_BRANDS } from '../../components/site/BrandMarquee';
import { assetUrl } from '../../lib/asset-url';
import { categories, products, settings, testimonials as testimonialsApi } from '../../lib/api';

export async function generateMetadata(): Promise<Metadata> {
  const s = await settings.get();
  return {
    title: s.seo_title || 'Aki Eletrônicos',
    description: s.seo_description,
    alternates: { canonical: '/' },
    openGraph: {
      type: 'website',
      title: s.seo_title,
      description: s.seo_description,
      images: s.og_image ? [assetUrl(s.og_image)!] : undefined,
    },
  };
}

const DIFERENCIAIS = [
  {
    icon: MessageCircle,
    title: 'Atendimento direto',
    description: 'Converse com a equipe pelo WhatsApp para esclarecer dúvidas e consultar as condições da compra.',
  },
  {
    icon: ShieldCheck,
    title: 'Informações transparentes',
    description: 'Consulte especificações, preços e condições disponíveis antes de entrar em contato.',
  },
  {
    icon: Smartphone,
    title: 'Compra assistida',
    description: 'Escolha seu produto no site e envie os detalhes do pedido diretamente para a loja.',
  },
];

export default async function HomePage() {
  const [s, categoryList, featured, onSale, testimonialList] = await Promise.all([
    settings.get(),
    categories.list(),
    products.list({ featured: true, pageSize: 8 }),
    products.list({ onSale: true, pageSize: 4 }),
    testimonialsApi.list(),
  ]);

  const siteUrl = s.app_url || 'http://localhost:3002';
  const whatsappNumber = s.whatsapp || '5541998132536';
  const heroVideo = assetUrl(s.hero_video || null);
  const heroPoster = assetUrl(s.hero_video_poster || null);
  const aboutVideo = assetUrl(s.about_video || null);
  const aboutPoster = assetUrl(s.about_video_poster || null);
  // Placeholder provisório (mesmo usado no site PHP) — substituir por foto real da loja.
  const lojaPhoto = '/images/loja.jpg';

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0">
          <div className="h-full w-full bg-gradient-to-br from-surface-1 via-bg to-surface-2" />
          <div className="animate-aurora pointer-events-none absolute -top-1/3 left-1/4 h-[60%] w-[60%] rounded-full bg-aki-green-500/20 blur-[90px]" />
        </div>

        {/* Phones and tablets give the video a band of its own: behind the text, a tall screen cropped away the
            animation, which sits on the right of the frame (74.5% across, so that point is centred here; the
            frame around it is black). From lg up the video is the background. */}
        {heroVideo && (
          <div className="relative aspect-[4/3] max-h-[60vh] w-full overflow-hidden bg-black lg:absolute lg:inset-0 lg:aspect-auto lg:max-h-none lg:bg-transparent">
            <HeroVideo
              src={heroVideo}
              poster={heroPoster ?? undefined}
              fit="object-cover max-lg:absolute max-lg:left-1/2 max-lg:top-0 max-lg:aspect-video max-lg:w-auto max-lg:max-w-none max-lg:-translate-x-[74.5%]"
            />
          </div>
        )}
        {/* Darken only behind the text column so the video stays bright on the rest of the frame */}
        <div className="pointer-events-none absolute inset-0 hidden lg:block">
          <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/50 to-bg/5" />
          <div className="absolute inset-0 bg-gradient-to-t from-bg/80 via-transparent to-transparent" />
        </div>

        <div
          className={`relative mx-auto flex max-w-[1200px] flex-col justify-center gap-6 px-4 sm:px-6 lg:min-h-[760px] lg:py-24 ${
            heroVideo ? 'max-lg:gap-4 max-lg:py-8' : 'min-h-[600px] py-24 sm:min-h-[680px]'
          }`}
        >
          <h1 className="animate-hero-in max-w-xl font-heading text-4xl font-extrabold leading-[1.02] tracking-[-0.04em] text-text sm:text-6xl">
            Seu próximo dispositivo está aqui.
          </h1>
          <p className="animate-hero-in max-w-md text-base text-text-muted sm:text-lg" style={{ animationDelay: '180ms' }}>
            Explore celulares, acessórios e tecnologia em um só lugar.
          </p>
          <div className="animate-hero-cta flex flex-wrap gap-3 mt-2" style={{ animationDelay: '480ms' }}>
            <Link
              href="/produtos"
              className={buttonStyles('primary', 'lg', 'transition-transform duration-200 hover:scale-[1.04] active:scale-[0.97]')}
            >
              Explorar produtos
            </Link>
            <HeroWhatsAppButton whatsappNumber={whatsappNumber} />
          </div>
        </div>
      </section>

      {/* APRESENTAÇÃO DA LOJA */}
      <section className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6">
        <div className="grid items-center gap-10 md:grid-cols-2">
          <Reveal className="reveal-left relative aspect-[4/3] overflow-hidden rounded-2xl border border-border">
            {aboutVideo ? (
              <HeroVideo src={aboutVideo} poster={aboutPoster ?? undefined} lazy />
            ) : (
              <Image src={lojaPhoto} alt="Loja Aki Eletrônicos" fill className="object-cover" sizes="(min-width: 768px) 560px, 100vw" />
            )}
          </Reveal>
          <Reveal delay={100} className="reveal-right flex flex-col gap-4">
            <h2 className="section-title">Conheça a Aki Eletrônicos</h2>
            <p className="text-text-muted leading-relaxed">
              Somos especialistas em assistência técnica de celulares e informática, oferecendo serviços ágeis,
              confiáveis e de alta qualidade. Trabalhamos com diversas marcas, incluindo Xiaomi, iPhone, JBL,
              Samsung e muitas outras.
            </p>
            <p className="text-text-muted leading-relaxed">
              Além disso, prestamos serviços de informática, como formatação, reparo de hardware e otimização de
              sistemas, garantindo soluções eficientes para seus dispositivos.
            </p>
            <Link href="/sobre" className={buttonStyles('secondary', 'md', 'self-start')}>
              Conhecer a loja
            </Link>
          </Reveal>
        </div>
      </section>

      {/* MARCAS */}
      <section className="border-t border-border bg-surface-1/40 py-16">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <Reveal>
            <h2 className="section-title mb-2">Marcas que você encontra aqui</h2>
            <p className="mb-8 max-w-md text-sm text-text-muted">
              Celulares, acessórios e áudio das marcas que você já conhece.
            </p>
          </Reveal>
        </div>
        <BrandMarquee brands={PHONE_BRANDS} />
      </section>

      {/* CATEGORIAS */}
      {categoryList.length > 0 && (
        <section className="border-t border-border bg-surface-1/40">
          <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6">
            <Reveal>
              <h2 className="section-title mb-8">Explore por categoria</h2>
            </Reveal>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {categoryList.map((c, i) => (
                <Reveal key={c.id} delay={i * 60} className="reveal-scale">
                  <Link href={`/categoria/${c.slug}`}>
                    <Card className="flex flex-col items-center gap-3 p-6 text-center transition-all duration-300 hover:border-aki-green-500/60 hover:-translate-y-1 hover:scale-[1.03] hover:shadow-[0_12px_30px_rgba(47,211,92,0.1)]">
                      <span className="font-heading text-sm font-semibold text-text">{c.name}</span>
                    </Card>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* DESTAQUES */}
      {featured.items.length > 0 && (
        <section className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6">
          <Reveal className="flex items-end justify-between mb-8">
            <h2 className="section-title">Produtos em destaque</h2>
            <Link href="/produtos" className="text-sm font-medium text-aki-green-400 transition-colors hover:text-aki-green-300">
              Ver todos
            </Link>
          </Reveal>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {featured.items.map((p, i) => (
              <Reveal key={p.id} delay={Math.min(i, 7) * 60}>
                <ProductCard product={p} whatsappNumber={whatsappNumber} siteUrl={siteUrl} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* PROMOÇÕES */}
      {onSale.items.length > 0 && (
        <section className="border-t border-border bg-surface-1/40">
          <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6">
            <Reveal>
              <h2 className="section-title mb-8">Ofertas que merecem sua atenção</h2>
            </Reveal>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {onSale.items.map((p, i) => (
                <Reveal key={p.id} delay={Math.min(i, 7) * 60}>
                  <ProductCard product={p} whatsappNumber={whatsappNumber} siteUrl={siteUrl} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* DIFERENCIAIS */}
      <section className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6">
        <Reveal>
          <h2 className="section-title mb-8 text-center">
            Uma experiência de compra simples
          </h2>
        </Reveal>
        <div className="grid gap-5 sm:grid-cols-3">
          {DIFERENCIAIS.map((d, i) => (
            <Reveal key={d.title} delay={i * 80} className="reveal-scale h-full">
              <Card className="group flex h-full flex-col p-6 transition-all duration-300 hover:border-aki-green-500/40 hover:-translate-y-1">
                <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-aki-green-500/10 text-aki-green-400 group-hover:animate-icon-pop">
                  <d.icon size={20} strokeWidth={1.8} />
                </span>
                <h3 className="font-heading text-base font-semibold mb-2">{d.title}</h3>
                <p className="text-sm text-text-muted leading-relaxed">{d.description}</p>
              </Card>
            </Reveal>
          ))}
        </div>
      </section>

      {/* DEPOIMENTOS (somente quando houver reais) */}
      {testimonialList.length > 0 && (
        <section className="border-t border-border bg-surface-1/40">
          <div className="mx-auto max-w-[1200px] px-4 py-20 sm:px-6">
            <Reveal>
              <h2 className="section-title mb-8">Quem compra, recomenda</h2>
            </Reveal>
            <div className="grid gap-5 sm:grid-cols-3">
              {testimonialList.map((t, i) => (
                <Reveal key={t.id} delay={i * 80}>
                  <Card className="p-6 transition-all duration-300 hover:border-aki-green-500/40">
                    <div className="flex gap-0.5 mb-3 text-warning" aria-label={`${t.rating} de 5 estrelas`}>
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star key={idx} size={14} strokeWidth={1.5} fill={idx < t.rating ? 'currentColor' : 'none'} />
                      ))}
                    </div>
                    <p className="text-sm text-text-muted leading-relaxed mb-3">&ldquo;{t.comment}&rdquo;</p>
                    <p className="text-sm font-medium text-text">
                      {t.authorName}
                      {t.context && <span className="text-text-muted font-normal"> — {t.context}</span>}
                    </p>
                  </Card>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA FINAL */}
      <Reveal className="reveal-scale mx-auto max-w-[1200px] px-4 py-20 text-center sm:px-6">
        <h2 className="section-title mb-3">Encontrou o que procurava?</h2>
        <p className="text-text-muted mb-8 max-w-md mx-auto">
          Escolha seu produto e converse com a Aki Eletrônicos para finalizar sua compra.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {/* Long label: let it wrap on narrow phones (max-sm: beats the nowrap and fixed height of buttonStyles). */}
          <Link
            href="/produtos"
            className={buttonStyles('primary', 'lg', 'max-sm:h-auto max-sm:min-h-14 max-sm:whitespace-normal max-sm:py-3 max-sm:text-center')}
          >
            Encontrar meu próximo dispositivo
          </Link>
          <HeroWhatsAppButton whatsappNumber={whatsappNumber} variant="secondary" />
        </div>
      </Reveal>
    </>
  );
}
