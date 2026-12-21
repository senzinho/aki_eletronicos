'use client';

import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { ProductThumb } from './ProductThumb';
import { Badge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import { buttonStyles } from '../ui/button-styles';
import { formatPrice } from '../../lib/format';
import { matchesSearch } from '../../lib/product-search';
import type { Product } from '../../lib/types';

interface ExportProductsModalProps {
  open: boolean;
  onClose: () => void;
  products: Product[];
  onExport: (selected: Product[]) => void;
}

const fieldStyles = 'rounded-xl border border-border bg-surface-1 py-2 text-sm text-text focus-visible:border-aki-green-500 focus-visible:outline-none';

/** Pick which products go into the catalog file. The choice stays while the page is open. */
export function ExportProductsModal({ open, onClose, products, onExport }: ExportProductsModalProps) {
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');

  const categories = useMemo(
    () => [...new Set(products.flatMap((p) => p.category?.name ?? []))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [products],
  );
  const visible = products.filter((p) => matchesSearch(p, query) && (!category || p.category?.name === category));
  // Keeps the list order and ignores anything deleted since it was ticked.
  const chosen = products.filter((p) => selected.has(p.id));
  const visibleChosen = visible.filter((p) => selected.has(p.id)).length;
  const allVisible = visible.length > 0 && visibleChosen === visible.length;
  const filtered = query.trim() !== '' || category !== '';

  function mark(list: Product[], on: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      for (const { id } of list) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  return (
    <Modal open={open} onClose={onClose} title="Exportar produtos">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <label className="relative min-w-44 flex-1">
            <span className="sr-only">Buscar produto para exportar</span>
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar produto…"
              className={`w-full pl-9 pr-3 ${fieldStyles}`}
            />
          </label>
          <select aria-label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)} className={`px-3 ${fieldStyles}`}>
            <option value="">Todas as categorias</option>
            {categories.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <label className="flex cursor-pointer items-center gap-3 px-3 text-sm font-semibold text-text">
          <input
            type="checkbox"
            checked={allVisible}
            disabled={visible.length === 0}
            ref={(el) => {
              if (el) el.indeterminate = visibleChosen > 0 && !allVisible;
            }}
            onChange={(e) => mark(visible, e.target.checked)}
            className="h-4 w-4 shrink-0 accent-aki-green-500"
          />
          Selecionar todos {filtered ? `os ${visible.length} da busca` : `(${visible.length})`}
        </label>

        <ul className="flex max-h-[36vh] flex-col gap-1.5 overflow-y-auto">
          {visible.map((p) => (
            <li key={p.id} className="shrink-0">
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-2 hover:border-aki-green-500/50 has-checked:border-aki-green-500 has-checked:bg-aki-green-500/10">
                <input
                  type="checkbox"
                  checked={selected.has(p.id)}
                  onChange={(e) => mark([p], e.target.checked)}
                  className="h-4 w-4 shrink-0 accent-aki-green-500"
                />
                <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-surface-1">
                  <ProductThumb product={p} size="40px" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-sm text-text">{p.name}</span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
                    {[p.sku && `SKU ${p.sku}`, p.category?.name, formatPrice(p.pricePix ?? p.priceTo)].filter(Boolean).join(' · ')}
                    {p.isSeminovo && <Badge tone="warning">Seminovo</Badge>}
                    {p.status === 'draft' && <Badge tone="neutral">Rascunho</Badge>}
                  </span>
                </span>
              </label>
            </li>
          ))}
          {visible.length === 0 && <li className="px-3 py-4 text-sm text-text-muted">Nada encontrado.</li>}
        </ul>

        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <p aria-live="polite" className="text-sm text-text-muted">
            {chosen.length === 1 ? '1 selecionado' : `${chosen.length} selecionados`}
          </p>
          {chosen.length > 0 && (
            <button type="button" onClick={() => setSelected(new Set())} className="text-xs text-text-muted underline hover:text-text">
              Limpar
            </button>
          )}
          <button type="button" disabled={chosen.length === 0} onClick={() => onExport(chosen)} className={buttonStyles('primary', 'sm', 'ml-auto')}>
            <Download size={16} aria-hidden />
            Exportar CSV
          </button>
        </div>
      </div>
    </Modal>
  );
}
