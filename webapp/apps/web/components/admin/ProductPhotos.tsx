'use client';

import { useEffect, useId, useRef, useState, type DragEvent } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ImagePlus, Loader2, Star, Trash2 } from 'lucide-react';
import { ConfirmButton } from './ConfirmButton';
import { assetUrl } from '../../lib/asset-url';
import { errorMessages } from '../../lib/api-errors';
import { products } from '../../lib/api';
import { prepareImage } from '../../lib/prepare-image';
import type { Product, ProductImage } from '../../lib/types';

interface ProductPhotosProps {
  product: Product;
  onChange: () => Promise<void> | void;
  notify: (text: string, options?: { tone?: 'success' | 'error' }) => void;
  /** true while a batch of photos is being sent */
  onUploadingChange?: (uploading: boolean) => void;
}

function Photo({ path, alt, sizes }: { path: string; alt: string; sizes: string }) {
  const src = assetUrl(path);
  return src ? <Image src={src} alt={alt} fill sizes={sizes} className="pointer-events-none object-contain p-2" /> : null;
}

function SortablePhoto({ image, position, onCover, onRemove }: { image: ProductImage; position: number; onCover: () => void; onRemove: () => Promise<void> }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: image.id });
  return (
    <li
      ref={setNodeRef}
      data-testid="gallery-photo"
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={clsx(
        'flex flex-col overflow-hidden rounded-xl border bg-surface-1',
        isDragging ? 'relative z-10 border-aki-green-500 shadow-2xl' : 'border-border',
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Foto ${position} da galeria. Arraste para mudar a posição.`}
        className="relative aspect-square w-full cursor-grab touch-none active:cursor-grabbing"
      >
        <Photo path={image.image} alt="" sizes="160px" />
        <span className="absolute left-1.5 top-1.5 rounded-md bg-black/60 px-1.5 text-[11px] font-semibold text-white">{position}</span>
      </button>
      <div className="flex items-center justify-between gap-2 border-t border-border px-2 py-1.5">
        <button type="button" onClick={onCover} className="inline-flex items-center gap-1 text-xs text-text-muted hover:text-aki-green-400">
          <Star size={13} /> Tornar capa
        </button>
        <ConfirmButton confirmLabel="Excluir?" onConfirm={onRemove} className="inline-flex items-center">
          <Trash2 size={14} aria-label={`Excluir foto ${position}`} />
        </ConfirmButton>
      </div>
    </li>
  );
}

export function ProductPhotos({ product, onChange, notify, onUploadingChange }: ProductPhotosProps) {
  const [gallery, setGallery] = useState(product.images);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const dndId = useId();

  // Keep the local (draggable) copy in sync with what the server returns.
  const [source, setSource] = useState(product.images);
  if (source !== product.images) {
    setSource(product.images);
    setGallery(product.images);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // A photo dropped outside the zone would otherwise make the browser open it and leave the page.
  useEffect(() => {
    const stop = (e: globalThis.DragEvent) => e.preventDefault();
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => {
      window.removeEventListener('dragover', stop);
      window.removeEventListener('drop', stop);
    };
  }, []);

  async function run(action: () => Promise<unknown>, success?: string) {
    setErrors([]);
    try {
      await action();
      if (success) notify(success);
    } catch (err) {
      setErrors(errorMessages(err));
    }
    await onChange();
  }

  async function upload(files: File[]) {
    if (!files.length || progress) return;
    setErrors([]);
    setProgress({ done: 0, total: files.length });
    onUploadingChange?.(true);
    const problems: string[] = [];
    let needsCover = !product.mainImage;
    let sent = 0;
    for (const [index, file] of files.entries()) {
      try {
        const ready = await prepareImage(file);
        if (needsCover) {
          await products.uploadMainImage(product.id, ready);
          needsCover = false;
        } else {
          await products.addImage(product.id, ready);
        }
        sent += 1;
      } catch (err) {
        problems.push(...errorMessages(err).map((m) => (m.includes(file.name) ? m : `${file.name}: ${m}`)));
      }
      setProgress({ done: index + 1, total: files.length });
    }
    await onChange();
    setProgress(null);
    onUploadingChange?.(false);
    setErrors(problems);
    if (sent) notify(sent === 1 ? 'Foto enviada.' : `${sent} fotos enviadas.`);
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    setDragOver(false);
    upload(Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/')));
  }

  async function handleReorder({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const next = arrayMove(gallery, gallery.findIndex((i) => i.id === active.id), gallery.findIndex((i) => i.id === over.id));
    setGallery(next);
    await run(() => products.reorderImages(product.id, next.map((i) => i.id)), 'Ordem das fotos salva.');
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-[220px_1fr]">
        {/* cover */}
        <div className="flex flex-col gap-2">
          <div className="relative aspect-square overflow-hidden rounded-2xl border border-aki-green-500/50 bg-surface-1">
            {product.mainImage ? (
              <Photo path={product.mainImage} alt="Foto de capa" sizes="220px" />
            ) : (
              <span className="absolute inset-0 flex items-center justify-center px-4 text-center text-xs text-text-muted">
                Sem capa: a primeira foto enviada vira a capa.
              </span>
            )}
            <span className="absolute left-2 top-2 rounded-full bg-aki-green-500 px-2.5 py-0.5 text-[11px] font-bold text-text-on-green">CAPA</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <button type="button" onClick={() => coverInputRef.current?.click()} disabled={Boolean(progress)} className="text-aki-green-400 hover:underline">
              {product.mainImage ? 'Trocar capa' : 'Escolher capa'}
            </button>
            {product.mainImage && (
              <ConfirmButton confirmLabel="Remover a capa?" onConfirm={() => run(() => products.removeMainImage(product.id), 'Capa removida.')}>
                Remover
              </ConfirmButton>
            )}
          </div>
          <input
            ref={coverInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            data-testid="cover-input"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) run(async () => products.uploadMainImage(product.id, await prepareImage(file)), 'Capa atualizada.');
            }}
          />
        </div>

        {/* drop zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={clsx(
            'flex min-h-44 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-6 text-center transition-colors',
            dragOver ? 'border-aki-green-400 bg-aki-green-500/10' : 'border-border bg-surface-1/40',
          )}
        >
          {progress ? (
            <>
              <Loader2 className="animate-spin text-aki-green-400" size={26} />
              <p className="text-sm text-text">
                Enviando {Math.min(progress.done + 1, progress.total)} de {progress.total}…
              </p>
              <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-border">
                <div className="h-full bg-aki-green-400 transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
              </div>
            </>
          ) : (
            <>
              <ImagePlus size={28} className="text-aki-green-400" />
              <p className="text-sm text-text">Arraste as fotos para cá</p>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="rounded-xl border border-aki-green-500 px-4 py-2 text-sm font-semibold text-text hover:bg-aki-green-500/10"
              >
                Escolher fotos
              </button>
              <p className="text-xs text-text-muted">Várias de uma vez. Fotos grandes são reduzidas automaticamente.</p>
            </>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            data-testid="gallery-input"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = '';
              upload(files);
            }}
          />
        </div>
      </div>

      {errors.length > 0 && (
        <ul role="alert" className="rounded-xl border border-danger/50 bg-danger/10 px-4 py-3 text-sm text-danger">
          {errors.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}

      {gallery.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-text-muted">Galeria: arraste pela foto para mudar a ordem em que aparece na página do produto.</p>
          <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleReorder}>
            <SortableContext items={gallery.map((i) => i.id)} strategy={rectSortingStrategy}>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {gallery.map((img, i) => (
                  <SortablePhoto
                    key={img.id}
                    image={img}
                    position={i + 1}
                    onCover={() => run(() => products.setCover(product.id, img.id), 'Nova capa definida.')}
                    onRemove={() => run(() => products.removeImage(img.id), 'Foto excluída.')}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        </div>
      )}
    </div>
  );
}
