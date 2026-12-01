'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { PageHeader } from '../../../../components/admin/PageHeader';
import { ProductOrderBoard } from '../../../../components/admin/ProductOrderBoard';
import { useToast } from '../../../../components/admin/useToast';
import { buttonStyles } from '../../../../components/ui/button-styles';
import { errorMessages } from '../../../../lib/api-errors';
import { products } from '../../../../lib/api';
import type { Product } from '../../../../lib/types';

export default function ProdutosAdminPage() {
  const [items, setItems] = useState<Product[] | null>(null);
  const [error, setError] = useState('');
  const { toast, show } = useToast();

  const load = useCallback(
    () =>
      products.listAdmin().then(
        (list) => {
          setItems(list);
          setError('');
        },
        (err) => setError(errorMessages(err)[0]),
      ),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <PageHeader
        title="Produtos"
        description="Cadastre, edite e arraste para escolher a ordem da vitrine."
        action={
          <Link href="/admin/produtos/novo" className={buttonStyles('primary', 'sm')}>
            Novo produto
          </Link>
        }
      />

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-danger/50 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}{' '}
          <button type="button" onClick={() => load()} className="font-semibold underline">
            Tentar de novo
          </button>
        </p>
      )}

      {items ? <ProductOrderBoard products={items} onReload={load} notify={show} /> : !error && <p className="text-sm text-text-muted">Carregando…</p>}
      {toast}
    </div>
  );
}
