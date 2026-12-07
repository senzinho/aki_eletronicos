'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle2, ExternalLink } from 'lucide-react';
import { PageHeader } from '../../../../../components/admin/PageHeader';
import { ProductPhotos } from '../../../../../components/admin/ProductPhotos';
import { ProductVariantsManager } from '../../../../../components/admin/ProductVariantsManager';
import { ProductForm } from '../../../../../components/admin/ProductForm';
import { useToast } from '../../../../../components/admin/useToast';
import { Card } from '../../../../../components/ui/Card';
import { errorMessages } from '../../../../../lib/api-errors';
import { brands, categories, products } from '../../../../../lib/api';
import type { Brand, Category, Product } from '../../../../../lib/types';

export default function EditarProdutoPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = Number(params.id);
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const [product, setProduct] = useState<Product | null>(null);
  const [brandList, setBrandList] = useState<Brand[]>([]);
  const [categoryList, setCategoryList] = useState<Category[]>([]);
  const [error, setError] = useState('');
  const { toast, show } = useToast();

  const load = useCallback(
    () =>
      Promise.all([products.getAdmin(id), brands.listAdmin(), categories.listAdmin()]).then(
        ([p, b, c]) => {
          setProduct(p);
          setBrandList(b);
          setCategoryList(c);
          setError('');
        },
        (err) => setError(errorMessages(err)[0]),
      ),
    [id],
  );

  useEffect(() => {
    load();
  }, [load]);

  const back = (
    <Link href="/admin/produtos" className="text-sm text-text-muted hover:text-text">
      ← Voltar para produtos
    </Link>
  );

  if (!product) {
    return (
      <div className="flex flex-col items-start gap-3">
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : <p className="text-sm text-text-muted">Carregando…</p>}
        {error && back}
      </div>
    );
  }

  // Set by the "new product" screen; only read on the client, after the data loaded.
  const justCreated = window.location.search.includes('criado=1');

  return (
    <div className="flex flex-col gap-6">
      <div>
        <PageHeader
          title={product.name}
          description={
            product.status !== 'published'
              ? 'Rascunho (não aparece na loja)'
              : product.isSeminovo
                ? 'Seminovo: publicado somente na página Seminovos'
                : 'Publicado na loja'
          }
          action={
            product.status === 'published' ? (
              <a href={`/produto/${product.slug}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm text-aki-green-400 hover:underline">
                Ver na loja <ExternalLink size={14} />
              </a>
            ) : undefined
          }
        />
        {back}
      </div>

      {justCreated && (
        <p className="flex items-center gap-2 rounded-xl border border-aki-green-500/40 bg-aki-green-500/10 px-4 py-3 text-sm text-text">
          <CheckCircle2 size={18} className="shrink-0 text-aki-green-400" />
          Produto criado! Passo 2 de 2: adicione as fotos e clique em “Salvar e voltar para a lista”.
        </p>
      )}

      <Card className="p-6">
        <h2 className="mb-4 font-heading text-base font-semibold">Fotos</h2>
        <ProductPhotos product={product} onChange={load} notify={show} onUploadingChange={setUploading} />
      </Card>

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
        <Card className="p-6">
          <h2 className="mb-5 font-heading text-base font-semibold">Dados do produto</h2>
          <ProductForm
            brands={brandList}
            categories={categoryList}
            product={product}
            submitLabel="Salvar e voltar para a lista"
            actionsSlot={actionsSlot}
            busyLabel={uploading ? 'Enviando fotos…' : undefined}
            onSubmit={async (data) => {
              await products.update(id, data);
              // The list confirms with a message (it reads this parameter once).
              router.push(`/admin/produtos?salvo=${id}`);
            }}
          />
        </Card>

        <Card className="p-6">
          <h2 className="mb-1 font-heading text-base font-semibold">Variantes</h2>
          <p className="mb-4 text-xs text-text-muted">Cor e/ou armazenamento, exibidos como seletores na página do produto.</p>
          <ProductVariantsManager productId={id} variants={product.variants ?? []} onChange={load} />
        </Card>
      </div>

      {/* The form's save bar lands here, so it stays on screen while working on photos too. */}
      <div ref={setActionsSlot} className="sticky bottom-0 z-30" />
      {toast}
    </div>
  );
}
