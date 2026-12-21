'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Download } from 'lucide-react';
import { ExportProductsModal } from '../../../../components/admin/ExportProductsModal';
import { PageHeader } from '../../../../components/admin/PageHeader';
import { ProductOrderBoard } from '../../../../components/admin/ProductOrderBoard';
import { useToast } from '../../../../components/admin/useToast';
import { buttonStyles } from '../../../../components/ui/button-styles';
import { errorMessages } from '../../../../lib/api-errors';
import { products } from '../../../../lib/api';
import { downloadCatalogCsv } from '../../../../lib/catalog-csv';
import type { Product } from '../../../../lib/types';

export default function ProdutosAdminPage() {
  const [items, setItems] = useState<Product[] | null>(null);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const { toast, show } = useToast();

  const load = useCallback(
    () =>
      products.listAdmin().then(
        (list) => {
          setItems(list);
          setError('');
          return list;
        },
        (err) => {
          setError(errorMessages(err)[0]);
          return undefined;
        },
      ),
    [],
  );

  useEffect(() => {
    load().then((list) => {
      // Coming back from the edit screen: confirm once, then clean the address bar.
      const savedId = Number(new URLSearchParams(window.location.search).get('salvo'));
      if (!list || !savedId) return;
      window.history.replaceState(null, '', window.location.pathname);
      const saved = list.find((p) => p.id === savedId);
      show(saved ? `“${saved.name}” salvo.` : 'Produto salvo.');
    });
  }, [load, show]);

  return (
    <div>
      <PageHeader
        title="Produtos"
        description="Cadastre, edite e arraste para escolher a ordem da vitrine."
        action={
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setExporting(true)}
              disabled={!items?.length}
              className={buttonStyles('secondary', 'sm')}
            >
              <Download size={16} aria-hidden />
              Exportar CSV
            </button>
            <Link href="/admin/produtos/novo" className={buttonStyles('primary', 'sm')}>
              Novo produto
            </Link>
          </div>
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

      {items ? <ProductOrderBoard products={items} onReload={async () => { await load(); }} notify={show} /> : !error && <p className="text-sm text-text-muted">Carregando…</p>}
      {items && (
        <ExportProductsModal
          open={exporting}
          onClose={() => setExporting(false)}
          products={items}
          onExport={(selected) => {
            downloadCatalogCsv(selected);
            setExporting(false);
            show(selected.length === 1 ? '1 produto exportado.' : `${selected.length} produtos exportados.`);
          }}
        />
      )}
      {toast}
    </div>
  );
}
