'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import clsx from 'clsx';
import {
  ExternalLink,
  Images,
  LayoutGrid,
  LogOut,
  MessageSquareText,
  Package,
  Plug,
  Recycle,
  Settings,
  Share2,
  Sparkles,
  Tags,
} from 'lucide-react';
import { auth } from '../../lib/api';
import type { AdminInfo } from '../../lib/types';

const NAV = [
  { href: '/admin', label: 'Visão geral', exact: true, icon: LayoutGrid },
  // CRM: painel de outro sistema, com login próprio; abre em outra aba
  { href: 'https://agente.htintelligence.com.br/painel/', label: 'CRM', icon: ExternalLink, external: true },
  { href: '/admin/produtos', label: 'Produtos', icon: Package },
  { href: '/admin/seminovos', label: 'Seminovos', icon: Recycle },
  { href: '/admin/marcas', label: 'Marcas', icon: Tags },
  { href: '/admin/categorias', label: 'Categorias', icon: LayoutGrid },
  { href: '/admin/banners', label: 'Banners', icon: Images },
  { href: '/admin/promocoes', label: 'Barra promocional', icon: Sparkles },
  { href: '/admin/depoimentos', label: 'Depoimentos', icon: MessageSquareText },
  { href: '/admin/links-sociais', label: 'Redes sociais', icon: Share2 },
  { href: '/admin/solicitacoes', label: 'Solicitações', icon: MessageSquareText },
  { href: '/admin/configuracoes', label: 'Configurações', icon: Settings },
  { href: '/admin/integracoes', label: 'Integrações', icon: Plug },
];

export function AdminSidebar({ admin }: { admin: AdminInfo }) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await auth.logout();
    router.push('/admin/login');
    router.refresh();
  }

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-border bg-surface-1 p-3 md:w-60 md:border-b-0 md:border-r md:p-4">
      <div className="mb-2 px-2 md:mb-6">
        <span className="font-heading text-base font-bold">Aki Eletrônicos</span>
        <p className="hidden text-xs text-text-muted md:block">Painel administrativo</p>
      </div>

      <nav aria-label="Seções do painel" className="flex gap-0.5 overflow-x-auto md:flex-1 md:flex-col md:overflow-visible">
        {NAV.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          const Icon = item.icon;
          const className = clsx(
            'flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors md:py-2.5',
            active ? 'bg-aki-green-500/15 text-aki-green-400' : 'text-text-muted hover:bg-surface-2 hover:text-text',
          );
          const content = (
            <>
              <Icon size={16} strokeWidth={1.8} className="shrink-0" />
              {item.label}
            </>
          );
          return item.external ? (
            <a key={item.href} href={item.href} target="_blank" rel="noopener noreferrer" className={className}>
              {content}
            </a>
          ) : (
            <Link key={item.href} href={item.href} className={className}>
              {content}
            </Link>
          );
        })}
      </nav>

      <div className="mt-2 border-t border-border pt-2 md:mt-3 md:pt-3">
        <p className="mb-2 hidden px-2 text-xs text-text-muted md:block">{admin.name}</p>
        <div className="flex gap-1 md:flex-col">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-text-muted transition-colors hover:bg-surface-2 hover:text-text"
          >
            <ExternalLink size={15} strokeWidth={1.8} />
            Ver site
          </Link>
          <button
            type="button"
            onClick={logout}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-text-muted transition-colors hover:bg-surface-2 hover:text-danger"
          >
            <LogOut size={15} strokeWidth={1.8} />
            Sair
          </button>
        </div>
      </div>
    </aside>
  );
}
