import { useMemo, useState } from 'react';
import { ArrowLeft, Box, Camera, RotateCw, ShoppingBag } from 'lucide-react';
import {
  formatEgp,
  getAvailableColorsForProduct,
  getAvailableSizesForColor,
  getVariantStock,
} from '../../lib/commerce';
import { Product3DViewer } from '../three/Product3DViewer';
import { isWebGLAvailable } from '../three/webglUtils';
import type { CartItem, Product } from '../../types/store';

export interface ProductDetailViewProps {
  product: Product;
  onBack: () => void;
  onAddToBag: (item: CartItem) => void;
}

export function ProductDetailView({
  product,
  onBack,
  onAddToBag,
}: ProductDetailViewProps) {
  const webGlOk = useMemo(() => isWebGLAvailable(), []);
  const [viewMode, setViewMode] = useState<'photo' | '3d'>(() =>
    product.modelUrl && webGlOk ? '3d' : 'photo',
  );
  const [turntable, setTurntable] = useState(false);

  const colors = useMemo(() => getAvailableColorsForProduct(product), [product]);
  const [selectedColor, setSelectedColor] = useState(
    () => colors[0]?.name ?? '',
  );
  const activeColorObj =
    colors.find((c) => c.name === selectedColor) ?? colors[0];

  const sizes = useMemo(
    () => getAvailableSizesForColor(product, activeColorObj?.name ?? ''),
    [product, activeColorObj],
  );
  const [selectedSize, setSelectedSize] = useState(
    () => sizes.find((s) => s.stock > 0)?.size ?? sizes[0]?.size ?? '',
  );

  const effectiveSize = sizes.some((s) => s.size === selectedSize)
    ? selectedSize
    : sizes.find((s) => s.stock > 0)?.size ?? sizes[0]?.size ?? '';

  const stock = getVariantStock(
    product,
    activeColorObj?.name ?? '',
    effectiveSize,
  );
  const activeVariant = product.variants.find(
    (v) => v.colorName === activeColorObj?.name && v.size === effectiveSize,
  );

  return (
    <div className="mx-auto w-full max-w-[1240px] px-6 py-10 md:py-14">
      <button
        type="button"
        onClick={onBack}
        className="mb-8 inline-flex items-center gap-2 text-xs font-medium text-[#A8A297] hover:text-[#F5F2EB]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Collection</span>
      </button>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left: 3D Garment Viewer / Studio Photography */}
        <div className="lg:col-span-7">
          <div className="relative aspect-[4/5] max-h-[580px] w-full overflow-hidden border border-[#27272E] bg-[#0C0C0E] shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
            {viewMode === '3d' && webGlOk ? (
              <Product3DViewer
                product={product}
                activeColorHex={activeColorObj?.hex ?? '#B99264'}
                turntable={turntable}
              />
            ) : product.imageUrl ? (
              <img
                src={product.imageUrl}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-[#A8A297]">
                Studio photograph pending
              </div>
            )}

            {/* Viewer Mode Switcher */}
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 border border-[#2C2C34] bg-[#121215]/95 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('photo')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                    viewMode === 'photo'
                      ? 'bg-[#F5F2EB] text-[#09090B]'
                      : 'text-[#A8A297] hover:text-[#F5F2EB]'
                  }`}
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Studio Photo</span>
                </button>
                {webGlOk && (
                  <button
                    type="button"
                    onClick={() => setViewMode('3d')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                      viewMode === '3d'
                        ? 'bg-[#F5F2EB] text-[#09090B]'
                        : 'text-[#A8A297] hover:text-[#F5F2EB]'
                    }`}
                  >
                    <Box className="h-3.5 w-3.5" />
                    <span>
                      {product.modelUrl ? '3D Garment Model' : '3D Silhouette'}
                    </span>
                  </button>
                )}
              </div>

              {viewMode === '3d' && (
                <button
                  type="button"
                  onClick={() => setTurntable((t) => !t)}
                  className="inline-flex items-center gap-1.5 border border-[#2C2C34] bg-[#121215]/95 px-3 py-2 text-xs font-medium text-[#F5F2EB] hover:border-[#D4B475]"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>{turntable ? 'Pause' : 'Rotate'}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="flex flex-col justify-start lg:col-span-5 lg:pl-4">
          <p className="text-xs tracking-wide text-[#D4B475]">
            {product.category} · {activeVariant?.sku ?? product.sku}
          </p>
          <h1 className="font-display mt-2 text-3xl font-normal text-[#F5F2EB] md:text-4xl">
            {product.name}
          </h1>

          <div className="mt-4 flex items-baseline justify-between border-b border-[#24242A] pb-4">
            <span className="text-2xl font-medium text-[#F5F2EB] tabular-nums">
              {formatEgp(product.priceEgp)}
            </span>
            <span className="text-xs font-medium text-[#D4B475]">
              {stock > 3
                ? `${stock} units available`
                : stock > 0
                  ? `Low stock · ${stock} left`
                  : 'Out of Stock'}
            </span>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-[#A8A297]">
            {product.description}
          </p>

          {/* Colors */}
          <div className="mt-6">
            <div className="flex items-center justify-between text-xs text-[#A8A297]">
              <span>Color</span>
              <span className="font-medium text-[#F5F2EB]">
                {activeColorObj?.name}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {colors.map((c) => {
                const isSelected = c.name === activeColorObj?.name;
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setSelectedColor(c.name)}
                    className={`flex h-10 items-center gap-2 border px-3 text-xs transition-colors ${
                      isSelected
                        ? 'border-[#D4B475] bg-[#1C1C22] text-[#F5F2EB]'
                        : 'border-[#2C2C34] bg-[#121215] text-[#A8A297] hover:border-[#5A5A66] hover:text-[#F5F2EB]'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/25"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span>{c.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sizes */}
          <div className="mt-6">
            <div className="flex items-center justify-between text-xs text-[#A8A297]">
              <span>Available Sizes</span>
              <span>Synced with Boutique POS</span>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {sizes.map((s) => {
                const isSelected = s.size === effectiveSize;
                const outOfStock = s.stock <= 0;
                return (
                  <button
                    key={s.size}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => setSelectedSize(s.size)}
                    className={`h-11 border text-xs font-medium transition-colors ${
                      outOfStock
                        ? 'cursor-not-allowed border-[#222228] bg-[#111114] text-[#555350] line-through'
                        : isSelected
                          ? 'border-[#F5F2EB] bg-[#F5F2EB] text-[#09090B]'
                          : 'border-[#2C2C34] bg-[#121215] text-[#F5F2EB] hover:border-[#D4B475]'
                    }`}
                  >
                    {s.size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Add to Bag CTA */}
          <button
            type="button"
            disabled={stock <= 0}
            onClick={() =>
              onAddToBag({
                productId: product.id,
                sku: activeVariant?.sku ?? product.sku,
                name: product.name,
                category: product.category,
                colorName: activeColorObj?.name ?? '',
                colorHex: activeColorObj?.hex ?? '#B99264',
                size: effectiveSize,
                quantity: 1,
                unitPriceEgp: product.priceEgp,
                maxStock: stock,
                imageUrl: product.imageUrl,
              })
            }
            className="mt-7 flex h-12 w-full items-center justify-center gap-2 bg-[#F5F2EB] text-xs font-medium tracking-wide text-[#09090B] transition-colors hover:bg-[#D4B475] disabled:cursor-not-allowed disabled:bg-[#3A3A42] disabled:text-[#8E8A82]"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>{stock > 0 ? 'Add to Bag' : 'Out of Stock'}</span>
          </button>

          {/* Craft & Specification Table */}
          <dl className="mt-8 divide-y divide-[#24242A] border-t border-b border-[#24242A] text-xs">
            <div className="flex justify-between py-3">
              <dt className="text-[#A8A297]">Composition</dt>
              <dd className="text-right font-medium text-[#F5F2EB]">
                {product.fabric || 'Natural Atelier Fiber'}
              </dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-[#A8A297]">Dispatch</dt>
              <dd className="text-right font-medium text-[#F5F2EB]">
                Cairo Same-Day · Egypt 48h
              </dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-[#A8A297]">Returns</dt>
              <dd className="text-right font-medium text-[#F5F2EB]">
                14-Day Boutique Exchange
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
