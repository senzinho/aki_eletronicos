'use client';

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import clsx from 'clsx';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
  type ScreenReaderInstructions,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowUpToLine, Check, GripVertical, ImageOff, LayoutGrid, List, Loader2, Pencil, Search, TriangleAlert, Undo2 } from 'lucide-react';
import { ConfirmButton } from './ConfirmButton';
import { Badge } from '../ui/Badge';
import { assetUrl } from '../../lib/asset-url';
import { errorMessages } from '../../lib/api-errors';
import { ApiError, products } from '../../lib/api';
import { formatPrice } from '../../lib/format';
import { LatestSaver } from '../../lib/latest-saver';
import type { Product } from '../../lib/types';

type View = 'list' | 'grid';
type SaveState = 'idle' | 'saving' | 'saved' | 'error';

interface ProductOrderBoardProps {
  products: Product[];
  onReload: () => Promise<void> | void;
  notify: (text: string, options?: { tone?: 'success' | 'error' }) => void;
}

const VIEW_KEY = 'aki-admin-product-view';

function readView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'list';
  } catch {
    return 'list';
  }
}

const INSTRUCTIONS: ScreenReaderInstructions = {
  draggable: 'Para reordenar, aperte espaço, use as setas para mover e aperte espaço de novo para soltar. Esc cancela.',
};

function Thumb({ product, size }: { product: Product; size: string }) {
  const src = assetUrl(product.mainImage ?? product.images[0]?.image ?? null);
  return src ? (
    <Image src={src} alt="" fill sizes={size} className="pointer-events-none object-contain p-1.5" />
  ) : (
    <ImageOff size={18} className="absolute inset-0 m-auto text-text-muted" />
  );
}

function Meta({ product }: { product: Product }) {
  return <>{[product.brand?.name, product.category?.name].filter(Boolean).join(' · ') || 'Sem marca/categoria'}</>;
}

interface ItemProps {
  product: Product;
  position: number;
  dragDisabled: boolean;
  onTop: () => void;
  onRemove: () => Promise<void>;
}

function useItem(id: number, disabled: boolean) {
  const sortable = useSortable({ id, disabled });
  const style: CSSProperties = {
    transform: CSS.Translate.toString(sortable.transform),
    transition: sortable.transition,
    opacity: sortable.isDragging ? 0.35 : 1,
  };
  return { ...sortable, style };
}

function Actions({ product, position, onTop, onRemove, dragDisabled }: ItemProps) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={onTop}
        disabled={dragDisabled || position === 1}
        aria-label={`Mover ${product.name} para o topo`}
        title="Mover para o topo"
        className="text-text-muted hover:text-aki-green-400 disabled:cursor-default disabled:opacity-30"
      >
        <ArrowUpToLine size={16} />
      </button>
      <Link href={`/admin/produtos/${product.id}`} aria-label={`Editar ${product.name}`} title="Editar" className="text-text-muted hover:text-aki-green-400">
        <Pencil size={15} />
      </Link>
      <ConfirmButton onConfirm={onRemove}>Excluir</ConfirmButton>
    </div>
  );
}

interface HandleProps {
  product: Product;
  /** must be the button itself: dnd-kit ignores keyboard drags that start elsewhere */
  ref: (node: HTMLElement | null) => void;
  attributes: object;
  listeners?: object;
  disabled: boolean;
}

function Handle({ product, ref, attributes, listeners, disabled }: HandleProps) {
  return (
    <button
      ref={ref}
      type="button"
      {...attributes}
      {...listeners}
      disabled={disabled}
      aria-label={`Arrastar ${product.name}`}
      className="flex h-9 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-text-muted hover:bg-surface-1 hover:text-text active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-30"
    >
      <GripVertical size={18} />
    </button>
  );
}

function Row(props: ItemProps) {
  const { product, position, dragDisabled } = props;
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, style } = useItem(product.id, dragDisabled);
  return (
    <li
      ref={setNodeRef}
      style={style}
      data-testid="order-item"
      data-id={product.id}
      className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface-2 p-2.5 pr-4 sm:flex-nowrap"
    >
      <Handle product={product} ref={setActivatorNodeRef} attributes={attributes} listeners={listeners} disabled={dragDisabled} />
      <span className="w-7 shrink-0 text-center font-heading text-sm font-bold tabular-nums text-aki-green-400">{position}</span>
      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-surface-1">
        <Thumb product={product} size="56px" />
      </div>
      <div className="min-w-0 flex-[1_1_10rem]">
        <Link href={`/admin/produtos/${product.id}`} className="block truncate font-medium text-text hover:text-aki-green-400">
          {product.name}
        </Link>
        <p className="truncate text-xs text-text-muted">
          <Meta product={product} />
        </p>
      </div>
      <span className="shrink-0 text-sm tabular-nums text-text">{formatPrice(product.pricePix ?? product.priceTo)}</span>
      <div className="flex shrink-0 gap-1.5">
        {product.isSeminovo && <Badge tone="warning">Seminovo</Badge>}
        {product.isFeatured && <Badge tone="green">Destaque</Badge>}
        <Badge tone={product.status === 'published' ? 'green' : 'neutral'}>{product.status === 'published' ? 'Publicado' : 'Rascunho'}</Badge>
      </div>
      <Actions {...props} />
    </li>
  );
}

/** Looks like the storefront card, so the grid reads as a preview of the shop. */
function Tile(props: ItemProps) {
  const { product, position, dragDisabled } = props;
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, style } = useItem(product.id, dragDisabled);
  return (
    <li
      ref={setNodeRef}
      style={style}
      data-testid="order-item"
      data-id={product.id}
      className={clsx('flex flex-col overflow-hidden rounded-2xl border border-border bg-surface-2', product.status === 'draft' && 'border-dashed')}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        disabled={dragDisabled}
        aria-label={`Arrastar ${product.name}`}
        className="relative aspect-square w-full cursor-grab touch-none bg-surface-1 active:cursor-grabbing disabled:cursor-default"
      >
        <Thumb product={product} size="240px" />
        <span className="absolute left-2 top-2 rounded-lg bg-black/65 px-2 py-0.5 text-xs font-bold text-white tabular-nums">{position}</span>
        {product.status === 'draft' && (
          <span className="absolute right-2 top-2 rounded-lg bg-black/65 px-2 py-0.5 text-[11px] font-semibold text-white">Rascunho</span>
        )}
      </button>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="line-clamp-2 text-sm font-medium text-text">{product.name}</p>
        {product.isSeminovo && <Badge tone="warning" className="w-fit">Seminovo</Badge>}
        <p className="text-sm font-bold text-aki-green-400">{formatPrice(product.pricePix ?? product.priceTo)}</p>
        <div className="mt-auto pt-2">
          <Actions {...props} />
        </div>
      </div>
    </li>
  );
}

function Status({ state }: { state: SaveState }) {
  const map: Record<SaveState, ReactNode> = {
    idle: <span className="text-text-muted">A ordem salva sozinha ao soltar.</span>,
    saving: (
      <>
        <Loader2 size={14} className="animate-spin text-aki-green-400" /> Salvando ordem…
      </>
    ),
    saved: (
      <>
        <Check size={14} className="text-aki-green-400" /> Ordem salva. A loja mostra em até 1 minuto.
      </>
    ),
    error: (
      <>
        <TriangleAlert size={14} className="text-danger" /> A última mudança não foi salva.
      </>
    ),
  };
  return (
    <p data-testid="save-state" data-state={state} aria-live="polite" className="inline-flex items-center gap-1.5 text-xs text-text">
      {map[state]}
    </p>
  );
}

export function ProductOrderBoard({ products: serverItems, onReload, notify }: ProductOrderBoardProps) {
  const [items, setItems] = useState(serverItems);
  const [source, setSource] = useState(serverItems);
  const [history, setHistory] = useState<Product[][]>([]);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View>(readView);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [activeId, setActiveId] = useState<number | null>(null);
  const dndId = useId();

  // A reload (after deleting, or after a conflict) replaces the local order.
  if (source !== serverItems) {
    setSource(serverItems);
    setItems(serverItems);
    setHistory([]);
  }

  const lastSaved = useRef(serverItems);
  const handlers = useRef({ onReload, notify });
  useEffect(() => {
    handlers.current = { onReload, notify };
  });
  useEffect(() => {
    lastSaved.current = serverItems;
  }, [serverItems]);

  // Created on the first drag; one instance so saves are serialized.
  const saver = useRef<LatestSaver<Product[]> | null>(null);
  function createSaver() {
    return new LatestSaver<Product[]>((list) => products.reorder(list.map((p) => p.id)), {
      saved: (list) => {
        lastSaved.current = list;
      },
      idle: () => setSaveState('saved'),
      failed: (err) => {
        setSaveState('error');
        setItems(lastSaved.current);
        setHistory([]);
        handlers.current.notify(errorMessages(err)[0], { tone: 'error' });
        if (err instanceof ApiError && err.status === 409) handlers.current.onReload();
      },
    });
  }

  const searching = query.trim() !== '';
  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR');
    if (!q) return items;
    return items.filter((p) =>
      [p.name, p.brand?.name, p.category?.name, p.isSeminovo ? 'seminovo' : null].some((v) => v?.toLocaleLowerCase('pt-BR').includes(q)),
    );
  }, [items, query]);

  const positionOf = useMemo(() => new Map(items.map((p, i) => [p.id, i + 1])), [items]);
  const nameOf = (id: string | number) => items.find((p) => p.id === id)?.name ?? 'produto';

  const announcements: Announcements = {
    onDragStart: ({ active }) => `${nameOf(active.id)} selecionado, na posição ${positionOf.get(Number(active.id))}.`,
    onDragOver: ({ active, over }) => (over ? `${nameOf(active.id)} sobre a posição ${positionOf.get(Number(over.id))}.` : undefined),
    onDragEnd: ({ active, over }) => (over ? `${nameOf(active.id)} solto na posição ${positionOf.get(Number(over.id))}.` : 'Solto.'),
    onDragCancel: ({ active }) => `Movimento de ${nameOf(active.id)} cancelado.`,
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function save(next: Product[]) {
    setItems(next);
    setSaveState('saving');
    saver.current ??= createSaver();
    saver.current.push(next);
  }

  function move(next: Product[]) {
    setHistory((h) => [...h.slice(-19), items]);
    save(next);
  }

  function undo() {
    const previous = history.at(-1);
    if (!previous) return;
    setHistory((h) => h.slice(0, -1));
    save(previous);
  }

  function handleDragStart({ active }: DragStartEvent) {
    setActiveId(Number(active.id));
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    if (!over || active.id === over.id) return;
    const from = items.findIndex((p) => p.id === active.id);
    const to = items.findIndex((p) => p.id === over.id);
    move(arrayMove(items, from, to));
  }

  function toTop(id: number) {
    const from = items.findIndex((p) => p.id === id);
    if (from > 0) move(arrayMove(items, from, 0));
  }

  async function remove(product: Product) {
    try {
      await products.remove(product.id);
      notify(`“${product.name}” excluído.`);
    } catch (err) {
      notify(errorMessages(err)[0], { tone: 'error' });
    }
    await onReload();
  }

  function changeView(next: View) {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      // private mode: the choice just isn't remembered
    }
  }

  const itemProps = (product: Product): ItemProps => ({
    product,
    position: positionOf.get(product.id)!,
    dragDisabled: searching,
    onTop: () => toTop(product.id),
    onRemove: () => remove(product),
  });

  const active = items.find((p) => p.id === activeId);

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-surface-1 py-12 text-center text-sm text-text-muted">
        Nenhum produto ainda. Clique em “Novo produto” para começar.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-52 flex-1 sm:max-w-xs">
          <span className="sr-only">Buscar produto</span>
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar produto…"
            className="w-full rounded-xl border border-border bg-surface-1 py-2 pl-9 pr-3 text-sm text-text focus-visible:border-aki-green-500 focus-visible:outline-none"
          />
        </label>
        <div role="group" aria-label="Modo de exibição" className="inline-flex rounded-xl border border-border p-1">
          {([
            ['list', 'Lista', List],
            ['grid', 'Vitrine', LayoutGrid],
          ] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => changeView(key)}
              className={clsx(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                view === key ? 'bg-aki-green-500/15 text-aki-green-400' : 'text-text-muted hover:text-text',
              )}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={undo}
          disabled={history.length === 0}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-semibold text-text-muted hover:text-text disabled:opacity-40"
        >
          <Undo2 size={14} /> Desfazer
        </button>
        <div className="ml-auto">
          <Status state={saveState} />
        </div>
      </div>

      <p className="text-xs text-text-muted">
        {searching
          ? 'Limpe a busca para arrastar e mudar a ordem.'
          : 'Arraste para escolher a ordem em que os produtos aparecem na loja (o 1º aparece primeiro). Produtos novos entram no topo.'}
      </p>

      <DndContext
        id={dndId}
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveId(null)}
        accessibility={{ announcements, screenReaderInstructions: INSTRUCTIONS }}
      >
        <SortableContext items={visible.map((p) => p.id)} strategy={view === 'list' ? verticalListSortingStrategy : rectSortingStrategy}>
          {view === 'list' ? (
            <ul className="flex flex-col gap-2">
              {visible.map((p) => (
                <Row key={p.id} {...itemProps(p)} />
              ))}
            </ul>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
              {visible.map((p) => (
                <Tile key={p.id} {...itemProps(p)} />
              ))}
            </ul>
          )}
        </SortableContext>

        <DragOverlay>
          {active && (
            <div className="flex cursor-grabbing items-center gap-3 rounded-2xl border border-aki-green-500 bg-surface-2 p-2.5 shadow-[0_20px_45px_rgba(0,0,0,0.45)]">
              <GripVertical size={18} className="text-aki-green-400" />
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-surface-1">
                <Thumb product={active} size="56px" />
              </div>
              <p className="min-w-0 truncate text-sm font-semibold text-text">{active.name}</p>
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {searching && visible.length === 0 && <p className="text-sm text-text-muted">Nada encontrado para “{query}”.</p>}
    </div>
  );
}
