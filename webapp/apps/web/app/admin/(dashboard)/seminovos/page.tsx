'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ExternalLink, Pencil } from 'lucide-react';
import { ImageUploadField } from '../../../../components/admin/ImageUploadField';
import { PageHeader } from '../../../../components/admin/PageHeader';
import { useToast } from '../../../../components/admin/useToast';
import { Badge } from '../../../../components/ui/Badge';
import { Card } from '../../../../components/ui/Card';
import { Input, Textarea } from '../../../../components/ui/Field';
import { buttonStyles } from '../../../../components/ui/button-styles';
import { errorMessages } from '../../../../lib/api-errors';
import { products, settings as settingsApi } from '../../../../lib/api';
import { formatPrice } from '../../../../lib/format';
import { SEMINOVOS_DEFAULTS, SEMINOVOS_LIMITS } from '../../../../lib/seminovos';
import type { Product, SiteSettings } from '../../../../lib/types';

export default function SeminovosAdminPage() {
  const [values, setValues] = useState<SiteSettings | null>(null);
  const [items, setItems] = useState<Product[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const { toast, show } = useToast();

  const load = useCallback(
    () =>
      Promise.all([settingsApi.get(), products.listAdmin()]).then(
        ([s, list]) => {
          setValues(s);
          setItems(list.filter((p) => p.isSeminovo));
          setError('');
        },
        (err) => setError(errorMessages(err)[0]),
      ),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function save(changes: Record<string, string>, message: string) {
    setSaving(true);
    try {
      setValues(await settingsApi.update(changes));
      show(message);
    } catch (err) {
      show(errorMessages(err)[0], { tone: 'error' });
    } finally {
      setSaving(false);
    }
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    save(
      {
        seminovos_titulo: String(form.get('seminovos_titulo') ?? '').trim(),
        seminovos_introducao: String(form.get('seminovos_introducao') ?? '').trim(),
      },
      'Textos salvos. A página atualiza em até 1 minuto.',
    );
  }

  return (
    <div>
      <PageHeader
        title="Seminovos"
        description="Textos da página e os aparelhos marcados com a tag Seminovo."
        action={
          <Link href="/admin/produtos/novo?seminovo=1" className={buttonStyles('primary', 'sm')}>
            Cadastrar seminovo
          </Link>
        }
      />
      <a href="/seminovos" target="_blank" rel="noopener" className="mb-5 inline-flex items-center gap-1.5 text-sm text-aki-green-400 hover:underline">
        Ver a página Seminovos <ExternalLink size={14} />
      </a>

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-danger/50 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}{' '}
          <button type="button" onClick={() => load()} className="font-semibold underline">
            Tentar de novo
          </button>
        </p>
      )}
      {!values && !error && <p className="text-sm text-text-muted">Carregando…</p>}

      {values && (
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <Card className="flex flex-col gap-5 p-6">
            <h2 className="font-heading text-base font-semibold">Topo da página</h2>
            <form onSubmit={onSubmit} className="flex flex-col gap-4">
              <Input
                id="seminovos_titulo"
                name="seminovos_titulo"
                label="Headline (título principal)"
                maxLength={SEMINOVOS_LIMITS.titulo}
                placeholder={SEMINOVOS_DEFAULTS.titulo}
                defaultValue={values.seminovos_titulo ?? ''}
                hint="Se ficar vazio, usa o texto em cinza."
              />
              <Textarea
                id="seminovos_introducao"
                name="seminovos_introducao"
                label="Introdução"
                maxLength={SEMINOVOS_LIMITS.introducao}
                placeholder={SEMINOVOS_DEFAULTS.introducao}
                defaultValue={values.seminovos_introducao ?? ''}
                hint="Aparece abaixo da headline. Bom lugar para explicar garantia e estado dos aparelhos."
              />
              <button type="submit" disabled={saving} className={buttonStyles('primary', 'md', 'self-start')}>
                {saving ? 'Salvando…' : 'Salvar textos'}
              </button>
            </form>

            <div className="flex flex-col gap-2 border-t border-border pt-5">
              <ImageUploadField
                label="Imagem do topo (opcional)"
                currentUrl={values.seminovos_imagem || null}
                onUpload={async (file) => setValues(await settingsApi.uploadImage('seminovos_imagem', file))}
              />
              <p className="text-xs text-text-muted">Aparece ao lado do título. Referência: 1200×900px (proporção 4:3).</p>
              {values.seminovos_imagem && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => save({ seminovos_imagem: '' }, 'Imagem removida.')}
                  className="self-start text-xs text-danger hover:underline"
                >
                  Remover imagem
                </button>
              )}
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="mb-1 font-heading text-base font-semibold">Aparelhos seminovos ({items.length})</h2>
            <p className="mb-4 text-xs text-text-muted">
              Para mudar a ordem na vitrine, arraste na lista de <Link href="/admin/produtos" className="underline hover:text-text">Produtos</Link>.
            </p>
            {items.length === 0 ? (
              <p className="text-sm text-text-muted">
                Nenhum seminovo ainda. Use “Cadastrar seminovo” ou marque a tag Seminovo em um produto já cadastrado.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {items.map((p) => (
                  <li key={p.id}>
                    <Link href={`/admin/produtos/${p.id}`} className="group flex items-center gap-3 py-2.5">
                      <span className="min-w-0 flex-1 truncate text-sm text-text group-hover:text-aki-green-400">{p.name}</span>
                      <span className="shrink-0 text-sm tabular-nums text-text">{formatPrice(p.pricePix ?? p.priceTo)}</span>
                      {p.status === 'draft' && <Badge tone="neutral">Rascunho</Badge>}
                      <Pencil size={14} className="shrink-0 text-text-muted group-hover:text-aki-green-400" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
      {toast}
    </div>
  );
}
