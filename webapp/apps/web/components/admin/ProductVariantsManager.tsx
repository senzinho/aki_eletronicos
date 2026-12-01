'use client';

import { useState, type FormEvent } from 'react';
import { ConfirmButton } from './ConfirmButton';
import { buttonStyles } from '../ui/button-styles';
import { errorMessages } from '../../lib/api-errors';
import { products } from '../../lib/api';
import { formatPrice } from '../../lib/format';
import { PRODUCT_LIMITS, parseMoney } from '../../lib/product-form';
import type { ProductVariant } from '../../lib/types';

interface ProductVariantsManagerProps {
  productId: number;
  variants: ProductVariant[];
  onChange: () => void;
}

const inputClass = 'w-full rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-sm';

export function ProductVariantsManager({ productId, variants, onChange }: ProductVariantsManagerProps) {
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(action: () => Promise<unknown>) {
    setError('');
    setBusy(true);
    try {
      await action();
      onChange();
      return true;
    } catch (err) {
      setError(errorMessages(err).join(' '));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addVariant(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const color = String(form.get('color') ?? '').trim();
    const storage = String(form.get('storage') ?? '').trim();
    const price = parseMoney(String(form.get('priceOverride') ?? ''));
    if (!color && !storage) return setError('Informe a cor ou o armazenamento.');
    if (Number.isNaN(price)) return setError('Preço da variante inválido. Ex.: 1.599,90');
    const ok = await run(() =>
      products.addVariant(productId, {
        color: color || undefined,
        storage: storage || undefined,
        priceOverride: price ?? undefined,
        isAvailable: true,
      }),
    );
    if (ok) setAdding(false);
  }

  return (
    <div className="flex flex-col gap-3">
      {variants.length > 0 && (
        <ul className="flex flex-col gap-2">
          {variants.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-1 px-4 py-2.5 text-sm">
              <span>
                {[v.color, v.storage].filter(Boolean).join(' · ') || 'Variante'}
                {v.priceOverride && <span className="text-text-muted"> — {formatPrice(v.priceOverride)} no Pix</span>}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => products.updateVariant(v.id, { isAvailable: !v.isAvailable }))}
                  className="text-xs text-aki-green-400 hover:underline"
                >
                  {v.isAvailable ? 'Disponível' : 'Indisponível'}
                </button>
                <ConfirmButton onConfirm={async () => { await run(() => products.removeVariant(v.id)); }}>Excluir</ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <form onSubmit={addVariant} noValidate className="flex flex-col gap-2 rounded-xl border border-border bg-surface-1 p-3">
          <label className="flex flex-col gap-1 text-xs text-text-muted">
            Cor
            <input name="color" maxLength={PRODUCT_LIMITS.variant} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">
            Armazenamento
            <input name="storage" maxLength={PRODUCT_LIMITS.variant} placeholder="128GB" className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">
            Preço no Pix (opcional)
            <input name="priceOverride" inputMode="decimal" placeholder="0,00" className={inputClass} />
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={buttonStyles('primary', 'sm')}>
              {busy ? 'Salvando…' : 'Adicionar'}
            </button>
            <button type="button" onClick={() => { setAdding(false); setError(''); }} className={buttonStyles('ghost', 'sm')}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className={buttonStyles('secondary', 'sm', 'self-start')}>
          + Nova variante
        </button>
      )}
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
