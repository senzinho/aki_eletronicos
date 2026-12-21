import Image from 'next/image';
import { ImageOff } from 'lucide-react';
import { assetUrl } from '../../lib/asset-url';
import type { Product } from '../../lib/types';

/** The product's cover, filling a positioned parent. */
export function ProductThumb({ product, size }: { product: Product; size: string }) {
  const src = assetUrl(product.mainImage ?? product.images[0]?.image ?? null);
  return src ? (
    <Image src={src} alt="" fill sizes={size} className="pointer-events-none object-contain p-1.5" />
  ) : (
    <ImageOff size={18} className="absolute inset-0 m-auto text-text-muted" />
  );
}
