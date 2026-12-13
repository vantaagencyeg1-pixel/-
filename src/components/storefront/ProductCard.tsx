import { useState } from 'react';
import { formatEgp } from '../../lib/commerce';
import type { Product } from '../../types/store';

export interface ProductCardProps {
  product: Product;
  onSelect: (productId: string) => void;
}

export function ProductCard({ product, onSelect }: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article className="group flex flex-col">
      <button
        type="button"
        onClick={() => onSelect(product.id)}
        className="relative aspect-[3/4] w-full overflow-hidden border border-[#27272E] bg-[#141418] text-left shadow-[0_14px_34px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.06)] transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-[#D4B475]/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4B475]"
      >
        {product.imageUrl && !imgFailed ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-[#141418] p-6 text-center">
            <span className="font-display text-xl text-[#F5F2EB]">{product.name}</span>
            <span className="mt-1 text-xs text-[#A8A297]">{product.category}</span>
          </div>
        )}
      </button>

      <div className="mt-3 flex flex-col gap-1">
        <div className="flex items-center gap-2 text-xs text-[#A8A297]">
          <span>{product.category}</span>
          <span aria-hidden="true">·</span>
          <span className={product.totalStock > 0 ? 'text-[#D4B475]' : 'text-[#7D786F]'}>
            {product.totalStock > 0
              ? product.isNewArrival
                ? 'New In'
                : 'In Stock'
              : 'Out of Stock'}
          </span>
        </div>

        <div className="flex items-baseline justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelect(product.id)}
            className="text-left text-base font-medium text-[#F5F2EB] transition-colors hover:text-[#D4B475] focus-visible:underline"
          >
            {product.name}
          </button>
          <span className="shrink-0 text-sm font-medium text-[#F5F2EB] tabular-nums">
            {formatEgp(product.priceEgp)}
          </span>
        </div>

        <div className="mt-1 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {(product.colors ?? []).slice(0, 4).map((c) => (
              <span
                key={c.name}
                title={c.name}
                className="h-2.5 w-2.5 rounded-full border border-white/25"
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => onSelect(product.id)}
            className="text-xs font-medium text-[#A8A297] underline decoration-[#3A3A44] underline-offset-4 transition-colors hover:text-[#F5F2EB] hover:decoration-[#D4B475]"
          >
            View Piece
          </button>
        </div>
      </div>
    </article>
  );
}
