'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageHeader } from '../../../../../components/admin/PageHeader';
import { Card } from '../../../../../components/ui/Card';
import { ProductForm } from '../../../../../components/admin/ProductForm';
import { errorMessages } from '../../../../../lib/api-errors';
import { brands, categories, products } from '../../../../../lib/api';
import type { Brand, Category } from '../../../../../lib/types';

export default function NovoProdutoPage({ searchParams }: { searchParams: Promise<{ seminovo?: string }> }) {
  const router = useRouter();
  // The "Cadastrar seminovo" button on the Seminovos screen opens the form with the tag checked.
  const seminovo = use(searchParams).seminovo === '1';
  const [brandList, setBrandList] = useState<Brand[]>([]);
  const [categoryList, setCategoryList] = useState<Category[]>([]);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    Promise.all([brands.listAdmin(), categories.listAdmin()]).then(
      ([b, c]) => {
        setBrandList(b);
        setCategoryList(c);
      },
      (err) => setLoadError(errorMessages(err)[0]),
    );
  }, []);

  return (
    <div>
      <PageHeader
        title={seminovo ? 'Novo seminovo' : 'Novo produto'}
        description="Passo 1 de 2: dados do produto. Na próxima tela você envia as fotos e variantes."
      />
      <Link href="/admin/produtos" className="mb-4 inline-block text-sm text-text-muted hover:text-text">
        ← Voltar para produtos
      </Link>
      {loadError && (
        <p role="alert" className="mb-4 text-sm text-danger">
          Marcas e categorias não carregaram: {loadError}
        </p>
      )}
      <Card className="max-w-3xl p-6">
        <ProductForm
          brands={brandList}
          categories={categoryList}
          submitLabel="Criar produto"
          defaultSeminovo={seminovo}
          onSubmit={async (data) => {
            const created = await products.create(data);
            router.push(`/admin/produtos/${created.id}?criado=1`);
          }}
        />
      </Card>
    </div>
  );
}
