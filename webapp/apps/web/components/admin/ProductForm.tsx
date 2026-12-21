'use client';

import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { AlertTriangle } from 'lucide-react';
import { Input, Select, Textarea } from '../ui/Field';
import { buttonStyles } from '../ui/button-styles';
import { CardPricePreview } from './CardPricePreview';
import { MAX_CARD_INSTALLMENTS, toCents } from '../../lib/card-fees';
import { errorMessages } from '../../lib/api-errors';
import {
  PRODUCT_LIMITS,
  charCount,
  formatMoneyInput,
  parseMoney,
  priceWarnings,
  toFormValues,
  toPayload,
  validateProduct,
  type ProductFormValues,
} from '../../lib/product-form';
import type { Brand, Category, Product } from '../../lib/types';

interface ProductFormProps {
  brands: Brand[];
  categories: Category[];
  product?: Product;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
  submitLabel: string;
  /** Renders the save bar into this element (so it can stay visible outside the form's card). */
  actionsSlot?: HTMLElement | null;
  /** While set, saving waits and the button shows this text (e.g. photos still uploading). */
  busyLabel?: string;
  /** Starts a new product with the "Seminovo" tag already checked. */
  defaultSeminovo?: boolean;
}

type Field = keyof ProductFormValues;

function Counter({ value, max }: { value: string; max: number }) {
  const n = charCount(value.trim());
  return (
    <span className={clsx('self-end text-[11px] tabular-nums', n > max ? 'font-semibold text-danger' : 'text-text-muted')}>
      {n}/{max}
    </span>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 border-t border-border pt-5 first:border-0 first:pt-0">
      <legend className="mb-3 font-heading text-sm font-semibold text-text">{title}</legend>
      {children}
    </fieldset>
  );
}

export function ProductForm({ brands, categories, product, onSubmit, submitLabel, actionsSlot, busyLabel, defaultSeminovo }: ProductFormProps) {
  const formId = useId();
  const [values, setValues] = useState<ProductFormValues>(() => ({
    ...toFormValues(product),
    ...(!product && defaultSeminovo ? { isSeminovo: true } : {}),
  }));
  const [savedValues, setSavedValues] = useState(values);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const serverErrorsRef = useRef<HTMLDivElement>(null);

  const errors = useMemo(() => validateProduct(values), [values]);
  const warnings = useMemo(() => priceWarnings(values), [values]);
  const pix = parseMoney(values.pricePix);
  const pixCents = pix !== null && !errors.pricePix ? toCents(pix) : null;
  const limit = Number(values.installmentMax);
  const previewInstallments = values.installmentMax.trim() && Number.isInteger(limit) && limit >= 1 && limit <= MAX_CARD_INSTALLMENTS ? limit : MAX_CARD_INSTALLMENTS;
  const dirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(savedValues), [values, savedValues]);

  // Don't lose typed changes by closing the tab by accident (edit screen only).
  useEffect(() => {
    if (!product || !dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [product, dirty]);

  useEffect(() => {
    if (serverErrors.length) serverErrorsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [serverErrors]);

  function set<K extends Field>(field: K, value: ProductFormValues[K]) {
    setValues((v) => ({ ...v, [field]: value }));
    setServerErrors([]);
  }

  /** Over-limit texts are flagged while typing; the rest after leaving the field or trying to save. */
  const errorFor = (field: Field) =>
    submitted || touched[field] || errors[field]?.startsWith('Passou') ? errors[field] : undefined;

  const text = (field: 'name' | 'sku' | 'subtitle' | 'installmentNote' | 'badge' | 'seoTitle' | 'seoDescription') => ({
    id: field,
    name: field,
    value: values[field],
    error: errorFor(field),
    onChange: (e: { target: { value: string } }) => set(field, e.target.value),
    onBlur: () => setTouched((t) => ({ ...t, [field]: true })),
    'aria-invalid': Boolean(errorFor(field)),
  });

  const money = (field: 'priceFrom' | 'pricePix') => ({
    id: field,
    name: field,
    type: 'text',
    inputMode: 'decimal' as const,
    placeholder: '0,00',
    autoComplete: 'off',
    value: values[field],
    error: errorFor(field),
    'aria-invalid': Boolean(errorFor(field)),
    onChange: (e: { target: { value: string } }) => set(field, e.target.value),
    onBlur: () => {
      setTouched((t) => ({ ...t, [field]: true }));
      const n = parseMoney(values[field]);
      if (n !== null && !Number.isNaN(n)) set(field, formatMoneyInput(n));
    },
  });

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving || busyLabel) return;
    setSubmitted(true);
    setServerErrors([]);
    const firstInvalid = Object.keys(errors)[0];
    if (firstInvalid) {
      const el = document.getElementById(firstInvalid);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
      return;
    }
    setSaving(true);
    try {
      await onSubmit(toPayload(values, product ? 'update' : 'create'));
      setSavedValues(values);
      setSubmitted(false);
    } catch (err) {
      setServerErrors(errorMessages(err));
    } finally {
      setSaving(false);
    }
  }

  const problemCount = Object.keys(errors).length;

  // `form={formId}` keeps the button submitting this form even when the bar is rendered elsewhere.
  const actions = (
    <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center gap-3 border-t border-border bg-surface-2/95 px-1 py-3 backdrop-blur">
      <button type="submit" form={formId} disabled={saving || Boolean(busyLabel)} className={buttonStyles('primary', 'md')}>
        {saving ? 'Salvando…' : (busyLabel ?? submitLabel)}
      </button>
      {submitted && problemCount > 0 && (
        <span role="alert" className="text-sm text-danger">
          Corrija {problemCount === 1 ? '1 campo destacado' : `${problemCount} campos destacados`} para salvar.
        </span>
      )}
      {product && dirty && problemCount === 0 && <span className="text-sm text-warning">Alterações ainda não salvas.</span>}
    </div>
  );

  return (
    <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
      {serverErrors.length > 0 && (
        <div ref={serverErrorsRef} role="alert" className="flex gap-3 rounded-xl border border-danger/50 bg-danger/10 p-4 text-sm">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-danger" />
          <div>
            <p className="font-semibold text-text">Não foi possível salvar:</p>
            <ul className="mt-1 list-disc pl-4 text-text-muted">
              {serverErrors.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <Section title="Informações">
        <div className="flex flex-col gap-1">
          <Input {...text('name')} label="Nome" required />
          <Counter value={values.name} max={PRODUCT_LIMITS.name} />
        </div>
        <div className="flex flex-col gap-1">
          <Input {...text('subtitle')} label="Subtítulo" hint="Uma frase curta, aparece abaixo do nome." />
          <Counter value={values.subtitle} max={PRODUCT_LIMITS.subtitle} />
        </div>
        <Textarea
          id="description"
          name="description"
          label="Descrição"
          rows={6}
          value={values.description}
          onChange={(e) => set('description', e.target.value)}
          hint="Pode colar o texto completo aqui, sem limite de tamanho."
        />
      </Section>

      <Section title="Preços">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            {...money('pricePix')}
            label="Preço no Pix (R$)"
            required
            hint={warnings.pricePix ?? 'O valor líquido que a loja quer receber. O preço no cartão é calculado a partir dele.'}
          />
          <Input {...money('priceFrom')} label="Preço anterior (R$)" hint={warnings.priceFrom ?? 'Opcional: mostra como oferta.'} />
        </div>
        <CardPricePreview pixCents={pixCents} maxInstallments={previewInstallments} />
        <Input
          id="installmentMax"
          name="installmentMax"
          label="Parcelas (máx.)"
          type="number"
          inputMode="numeric"
          min={1}
          max={18}
          placeholder="18"
          hint="Se vazio: até 18x."
          value={values.installmentMax}
          error={errorFor('installmentMax')}
          onChange={(e) => set('installmentMax', e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, installmentMax: true }))}
        />
        <div className="flex flex-col gap-1">
          <Input {...text('installmentNote')} label="Observação do parcelamento" />
          <Counter value={values.installmentNote} max={PRODUCT_LIMITS.installmentNote} />
        </div>
      </Section>

      <Section title="Organização">
        <label
          className={clsx(
            'flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors',
            values.isSeminovo ? 'border-aki-green-500 bg-aki-green-500/10' : 'border-border hover:border-aki-green-500/50',
          )}
        >
          <input
            id="isSeminovo"
            type="checkbox"
            checked={values.isSeminovo}
            onChange={(e) => set('isSeminovo', e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-aki-green-500"
          />
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-text">Tag Seminovo</span>
            <span className="text-xs text-text-muted">
              Marque se o aparelho é usado. Ele aparece somente na página Seminovos, e não no catálogo, nas ofertas nem na
              página inicial.
            </span>
          </span>
        </label>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Input {...text('sku')} label="SKU (código)" autoComplete="off" hint="Se vazio, o sistema usa o próximo número: 001, 002…" />
          <Input
            id="stock"
            name="stock"
            label="Estoque (unidades)"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            hint="Opcional. Só aparece no painel e no CSV."
            value={values.stock}
            error={errorFor('stock')}
            aria-invalid={Boolean(errorFor('stock'))}
            onChange={(e) => set('stock', e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, stock: true }))}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select id="brandId" name="brandId" label="Marca" value={values.brandId} onChange={(e) => set('brandId', e.target.value)}>
            <option value="">—</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Select id="categoryId" name="categoryId" label="Categoria" value={values.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
            <option value="">—</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <Input {...text('badge')} label="Selo" list="badge-options" placeholder="Novo, Oferta, Pix…" />
            <datalist id="badge-options">
              <option value="Novo" />
              <option value="Oferta" />
              <option value="Pix" />
              <option value="Lançamento" />
            </datalist>
            <Counter value={values.badge} max={PRODUCT_LIMITS.badge} />
          </div>
          <Select
            id="status"
            name="status"
            label="Status"
            value={values.status}
            onChange={(e) => set('status', e.target.value as ProductFormValues['status'])}
          >
            <option value="published">Publicado</option>
            <option value="draft">Rascunho</option>
          </Select>
        </div>
        <label className="flex items-center gap-2 text-sm text-text">
          <input
            type="checkbox"
            checked={values.isFeatured}
            onChange={(e) => set('isFeatured', e.target.checked)}
            className="h-4 w-4 accent-aki-green-500"
          />
          Produto em destaque
        </label>
        <p className="text-xs text-text-muted">A ordem na loja é definida arrastando os produtos na lista de produtos.</p>
      </Section>

      <Section title="SEO (opcional)">
        <div className="flex flex-col gap-1">
          <Input {...text('seoTitle')} label="Título SEO" hint="Se vazio, usa o nome." />
          <Counter value={values.seoTitle} max={PRODUCT_LIMITS.seoTitle} />
        </div>
        <div className="flex flex-col gap-1">
          <Input {...text('seoDescription')} label="Descrição SEO" hint="Se vazia, usa o subtítulo." />
          <Counter value={values.seoDescription} max={PRODUCT_LIMITS.seoDescription} />
        </div>
      </Section>

      {/* A slot that isn't mounted yet (null) renders nothing for one frame; undefined means inline. */}
      {actionsSlot === undefined ? actions : actionsSlot && createPortal(actions, actionsSlot)}
    </form>
  );
}
