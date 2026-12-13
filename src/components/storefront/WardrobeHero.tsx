import { Component, Suspense, lazy, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Check,
  Eye,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  ShoppingBag,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import {
  formatEgp,
  getAvailableColorsForProduct,
  getAvailableSizesForColor,
  getVariantStock,
} from '../../lib/commerce';
import { isWebGLAvailable, prefersReducedMotion } from '../three/webglUtils';
import type { CameraCommand, CameraPreset } from '../three/VirtualWardrobeScene';
import type { EquippedOutfit } from '../three/HumanModel3D';
import type { Banner, CartItem, GarmentType, Product } from '../../types/store';

const LazyWardrobeScene = lazy(() =>
  import('../three/VirtualWardrobeScene').then((m) => ({
    default: m.VirtualWardrobeScene,
  })),
);

type OutfitSlot = keyof EquippedOutfit;

function getOutfitSlot(garmentType: GarmentType): OutfitSlot {
  switch (garmentType) {
    case 'jacket':
      return 'outerwear';
    case 'shirt':
    case 'tshirt':
      return 'top';
    case 'trousers':
      return 'bottom';
    case 'accessory':
      return 'accessory';
  }
}

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export interface WardrobeHeroProps {
  products: Product[];
  heroBanner?: Banner;
  onAddToBag: (item: CartItem) => void;
  onViewProduct: (productId: string) => void;
  onExploreCollection: () => void;
}

export function WardrobeHero({
  products,
  heroBanner,
  onAddToBag,
  onViewProduct,
  onExploreCollection,
}: WardrobeHeroProps) {
  const [webGlSupported] = useState(() => isWebGLAvailable());
  const [studioPhotoMode, setStudioPhotoMode] = useState(() => prefersReducedMotion());
  const [preset, setPreset] = useState<CameraPreset>('salon');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [turntable, setTurntable] = useState(false);
  const [modelTurntable, setModelTurntable] = useState(false);
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
  const [selectedColorById, setSelectedColorById] = useState<Record<string, string>>({});
  const [selectedSizeById, setSelectedSizeById] = useState<Record<string, string>>({});
  const [dockOpen, setDockOpen] = useState(true);
  // undefined = use starter look default; null = user removed slot; string = user-equipped product ID
  const [slotOverrides, setSlotOverrides] = useState<
    Partial<Record<OutfitSlot, string | null>>
  >({});

  const wardrobePieces = useMemo(() => products.slice(0, 8), [products]);
  const selectedProduct = useMemo(
    () => wardrobePieces.find((p) => p.id === selectedId) ?? null,
    [wardrobePieces, selectedId],
  );
  const hoveredProduct = useMemo(
    () => wardrobePieces.find((p) => p.id === hoveredId) ?? null,
    [wardrobePieces, hoveredId],
  );

  useEffect(() => {
    if (!selectedProduct) {
      setTurntable(false);
    }
  }, [selectedProduct]);

  const activeColorHexById = useMemo(() => {
    const out: Record<string, string> = {};
    for (const p of wardrobePieces) {
      const colors = getAvailableColorsForProduct(p);
      const chosenName = selectedColorById[p.id] ?? colors[0]?.name;
      const match = colors.find((c) => c.name === chosenName) ?? colors[0];
      if (match) out[p.id] = match.hex;
    }
    return out;
  }, [wardrobePieces, selectedColorById]);

  // Starter curated look pre-dressed on the 3D human model + live overrides
  const resolvedSlotIds = useMemo(() => {
    const findDefault = (types: GarmentType[]) =>
      wardrobePieces.find((p) => types.includes(p.garmentType))?.id ?? null;

    const pickSlot = (slot: OutfitSlot, types: GarmentType[]) => {
      const override = slotOverrides[slot];
      if (override === null) return null;
      if (override && wardrobePieces.some((p) => p.id === override)) return override;
      return findDefault(types);
    };

    return {
      outerwear: pickSlot('outerwear', ['jacket']),
      top: pickSlot('top', ['shirt', 'tshirt']),
      bottom: pickSlot('bottom', ['trousers']),
      accessory:
        slotOverrides.accessory === undefined ? null : slotOverrides.accessory,
    };
  }, [wardrobePieces, slotOverrides]);

  const equippedOutfit = useMemo<EquippedOutfit>(() => {
    const byId = new Map(wardrobePieces.map((p) => [p.id, p]));
    const buildEntry = (id: string | null | undefined) => {
      if (!id) return undefined;
      const product = byId.get(id);
      if (!product) return undefined;
      return {
        product,
        colorHex:
          activeColorHexById[product.id] ??
          product.colors?.[0]?.hex ??
          '#B99264',
      };
    };

    return {
      outerwear: buildEntry(resolvedSlotIds.outerwear),
      top: buildEntry(resolvedSlotIds.top),
      bottom: buildEntry(resolvedSlotIds.bottom),
      accessory: buildEntry(resolvedSlotIds.accessory),
    };
  }, [wardrobePieces, resolvedSlotIds, activeColorHexById]);

  const equippedIds = useMemo(() => {
    const ids = new Set<string>();
    Object.values(resolvedSlotIds).forEach((id) => {
      if (id) ids.add(id);
    });
    return ids;
  }, [resolvedSlotIds]);

  const equippedProductsList = useMemo(() => {
    const slots: Array<{ slot: OutfitSlot; label: string; product?: Product; colorHex?: string }> = [
      {
        slot: 'outerwear',
        label: 'Outerwear',
        product: equippedOutfit.outerwear?.product,
        colorHex: equippedOutfit.outerwear?.colorHex,
      },
      {
        slot: 'top',
        label: 'Shirt / Tee',
        product: equippedOutfit.top?.product,
        colorHex: equippedOutfit.top?.colorHex,
      },
      {
        slot: 'bottom',
        label: 'Trousers',
        product: equippedOutfit.bottom?.product,
        colorHex: equippedOutfit.bottom?.colorHex,
      },
      {
        slot: 'accessory',
        label: 'Accessory',
        product: equippedOutfit.accessory?.product,
        colorHex: equippedOutfit.accessory?.colorHex,
      },
    ];
    return slots;
  }, [equippedOutfit]);

  const activePanelState = useMemo(() => {
    if (!selectedProduct) return null;
    const colors = getAvailableColorsForProduct(selectedProduct);
    const chosenColorName =
      selectedColorById[selectedProduct.id] ?? colors[0]?.name ?? '';
    const chosenColorObj =
      colors.find((c) => c.name === chosenColorName) ?? colors[0];
    const sizes = getAvailableSizesForColor(selectedProduct, chosenColorName);
    const defaultSize =
      sizes.find((s) => s.stock > 0)?.size ?? sizes[0]?.size ?? '';
    const chosenSize = selectedSizeById[selectedProduct.id] ?? defaultSize;
    const stock = getVariantStock(selectedProduct, chosenColorName, chosenSize);
    const variant = selectedProduct.variants.find(
      (v) => v.colorName === chosenColorName && v.size === chosenSize,
    );

    return {
      colors,
      chosenColorName,
      chosenColorHex: chosenColorObj?.hex ?? '#B99264',
      sizes,
      chosenSize,
      stock,
      sku: variant?.sku ?? selectedProduct.sku,
      isWorn: equippedIds.has(selectedProduct.id),
      slot: getOutfitSlot(selectedProduct.garmentType),
    };
  }, [selectedProduct, selectedColorById, selectedSizeById, equippedIds]);

  // Clicking a garment in the wardrobe dresses it onto the 3D human AND focuses its details
  const handleSelectProduct = (id: string) => {
    if (!id) {
      setSelectedId(null);
      return;
    }
    const piece = wardrobePieces.find((p) => p.id === id);
    if (piece) {
      const slot = getOutfitSlot(piece.garmentType);
      setSlotOverrides((prev) => ({ ...prev, [slot]: piece.id }));
    }
    setSelectedId((prev) => (prev === id ? null : id));
  };

  const toggleWearSelected = () => {
    if (!selectedProduct) return;
    const slot = getOutfitSlot(selectedProduct.garmentType);
    const currentlyWorn = equippedIds.has(selectedProduct.id);
    setSlotOverrides((prev) => ({
      ...prev,
      [slot]: currentlyWorn ? null : selectedProduct.id,
    }));
  };

  const buildCartItemForProduct = (product: Product): CartItem | null => {
    const colors = getAvailableColorsForProduct(product);
    const colorName = selectedColorById[product.id] ?? colors[0]?.name ?? '';
    const colorHex =
      colors.find((c) => c.name === colorName)?.hex ??
      colors[0]?.hex ??
      '#B99264';
    const sizes = getAvailableSizesForColor(product, colorName);
    const defaultSize =
      sizes.find((s) => s.stock > 0)?.size ?? sizes[0]?.size ?? '';
    const size = selectedSizeById[product.id] ?? defaultSize;
    const stock = getVariantStock(product, colorName, size);
    if (stock <= 0) return null;
    const variant = product.variants.find(
      (v) => v.colorName === colorName && v.size === size,
    );
    return {
      productId: product.id,
      sku: variant?.sku ?? product.sku,
      name: product.name,
      category: product.category,
      colorName,
      colorHex,
      size,
      quantity: 1,
      unitPriceEgp: product.priceEgp,
      maxStock: stock,
      imageUrl: product.imageUrl,
    };
  };

  const handleAddFullLookToBag = () => {
    for (const entry of equippedProductsList) {
      if (!entry.product) continue;
      const item = buildCartItemForProduct(entry.product);
      if (item) onAddToBag(item);
    }
  };

  const triggerCamera = (type: CameraCommand['type']) => {
    setCameraCommand({ type, nonce: Date.now() + Math.random() });
  };

  const fallbackSalon = (
    <div className="relative h-full w-full overflow-hidden bg-[#0B0B0E]">
      <img
        src={
          heroBanner?.imageUrl ||
          '/src/assets/images/hero_wardrobe_backdrop_1797123105680.jpg'
        }
        alt="STORE FLOW Virtual Wardrobe Showroom"
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover object-center opacity-45"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/40 to-transparent" />
      <div className="absolute inset-x-0 bottom-20 mx-auto max-w-6xl px-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
          {wardrobePieces.slice(0, 5).map((piece) => (
            <button
              key={piece.id}
              type="button"
              onClick={() => handleSelectProduct(piece.id)}
              className="group flex flex-col overflow-hidden border border-[#2C2C34] bg-[#141418]/95 p-2 text-left transition-transform hover:-translate-y-0.5 hover:border-[#D4B475]/60"
            >
              <div className="aspect-[3/4] w-full overflow-hidden bg-[#1B1B20]">
                {piece.imageUrl ? (
                  <img
                    src={piece.imageUrl}
                    alt={piece.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-[#A19B91]">
                    {piece.category}
                  </div>
                )}
              </div>
              <span className="mt-2 truncate text-xs font-medium text-[#F5F2EB]">
                {piece.name}
              </span>
              <span className="text-[11px] text-[#A19B91] tabular-nums">
                {formatEgp(piece.priceEgp)}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const wornCount = equippedProductsList.filter((s) => Boolean(s.product)).length;

  return (
    <section
      aria-label="Interactive 3D Virtual Wardrobe"
      className="w-full border-b border-[#24242A] bg-[#09090B]"
      data-testid="wardrobe-hero"
      data-selected-product={selectedId ?? ''}
    >
      {/* Editorial Header Strip cleanly separated from 3D stage */}
      <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-4 border-b border-[#24242A] px-6 py-5 md:flex-row md:items-end">
        <div>
          <p className="text-xs tracking-wide text-[#D4B475]">
            Cairo Atelier · Interactive 3D Fitting Room
          </p>
          <h1 className="font-display mt-1 text-3xl font-normal tracking-tight text-[#F5F2EB] text-balance md:text-5xl">
            {heroBanner?.title || 'The Virtual Wardrobe'}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#A8A297]">
            Click any garment in the glossy obsidian wardrobe to try it live on the 3D model, switch colors, and adjust your look.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExploreCollection}
            className="whitespace-nowrap shrink-0 bg-[#F5F2EB] px-5 py-2.5 text-xs font-medium tracking-wide text-[#09090B] transition-colors hover:bg-[#D4B475] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4B475]"
          >
            {heroBanner?.ctaLabel || 'Explore Collection'}
          </button>
          <button
            type="button"
            onClick={() => setStudioPhotoMode((v) => !v)}
            className="whitespace-nowrap shrink-0 border border-[#2F2F37] bg-[#141418] px-4 py-2.5 text-xs font-medium text-[#F5F2EB] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors hover:border-[#D4B475]/60 hover:bg-[#1A1A20]"
          >
            {studioPhotoMode ? '3D Wardrobe Mode' : 'Studio Photo Mode'}
          </button>
        </div>
      </div>

      {/* Unobstructed Glossy Black 3D Wardrobe + Fitting Model Stage */}
      <div className="relative h-[540px] w-full overflow-hidden bg-[#0B0B0E] lg:h-[600px]">
        {webGlSupported && !studioPhotoMode ? (
          <WebGLErrorBoundary fallback={fallbackSalon}>
            <Suspense fallback={fallbackSalon}>
              <LazyWardrobeScene
                products={wardrobePieces}
                selectedProductId={selectedId}
                hoveredProductId={hoveredId}
                equippedOutfit={equippedOutfit}
                equippedIds={equippedIds}
                activeColorHexById={activeColorHexById}
                preset={preset}
                turntable={turntable}
                modelTurntable={modelTurntable}
                cameraCommand={cameraCommand}
                onHoverProduct={setHoveredId}
                onSelectProduct={handleSelectProduct}
                onSelectModelPreset={() => setPreset('model')}
              />
            </Suspense>
          </WebGLErrorBoundary>
        ) : (
          fallbackSalon
        )}

        {/* Quick Camera Zoom & Model Spin Controls (top-left, unobstructed center) */}
        {!studioPhotoMode && webGlSupported && (
          <div className="absolute left-4 top-4 z-10 flex items-center gap-1 border border-[#2C2C34] bg-[#121215]/95 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]">
            <button
              type="button"
              aria-label="Zoom out wardrobe"
              onClick={() => triggerCamera('zoomOut')}
              className="flex h-8 w-8 items-center justify-center text-[#D8D3C8] transition-colors hover:bg-[#222229] hover:text-[#F5F2EB]"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Zoom in wardrobe"
              onClick={() => triggerCamera('zoomIn')}
              className="flex h-8 w-8 items-center justify-center text-[#D8D3C8] transition-colors hover:bg-[#222229] hover:text-[#F5F2EB]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Reset camera view"
              onClick={() => {
                setSelectedId(null);
                setPreset('salon');
                triggerCamera('reset');
              }}
              className="flex h-8 items-center gap-1.5 border-l border-[#27272E] px-2.5 text-[11px] font-medium text-[#D8D3C8] transition-colors hover:bg-[#222229] hover:text-[#F5F2EB]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={() => setModelTurntable((r) => !r)}
              data-testid="rotate-model-button"
              className={`flex h-8 items-center gap-1.5 border-l border-[#27272E] px-2.5 text-[11px] font-medium transition-colors ${
                modelTurntable
                  ? 'bg-[#D4B475] text-[#09090B]'
                  : 'text-[#D8D3C8] hover:bg-[#222229] hover:text-[#F5F2EB]'
              }`}
            >
              <RotateCw className="h-3 w-3" />
              <span>{modelTurntable ? 'Pause Model' : 'Rotate Model'}</span>
            </button>
          </div>
        )}

        {/* Hover Tooltip Caption */}
        {hoveredProduct && !selectedProduct && (
          <div className="pointer-events-none absolute left-1/2 top-4 z-10 -translate-x-1/2 border border-[#32323B] bg-[#121215]/95 px-4 py-2 text-center shadow-xl">
            <p className="text-xs font-medium text-[#F5F2EB]">{hoveredProduct.name}</p>
            <p className="text-[11px] text-[#D4B475] tabular-nums">
              {formatEgp(hoveredProduct.priceEgp)} · Click to try on model
            </p>
          </div>
        )}

        {/* Focused Garment Presentation Side Panel (Glossy Obsidian Lacquer) */}
        {selectedProduct && activePanelState && (
          <aside
            aria-label="Selected Garment Details"
            className="absolute right-3 top-3 bottom-16 z-20 flex w-[calc(100%-1.5rem)] max-w-sm flex-col justify-between overflow-y-auto border border-[#2F2F38] bg-[#121215]/95 p-4 shadow-[0_24px_60px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.08)] sm:right-6 sm:top-4 sm:bottom-20 sm:p-5"
            data-testid="wardrobe-focus-panel"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] text-[#A8A297]">
                    {selectedProduct.category} · {selectedProduct.sku}
                  </p>
                  <h2 className="font-display mt-0.5 text-xl font-normal text-[#F5F2EB] sm:text-2xl">
                    {selectedProduct.name}
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close garment focus"
                  onClick={() => setSelectedId(null)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center border border-[#2E2E36] bg-[#19191E] text-[#F5F2EB] hover:border-[#D4B475]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-2.5 flex items-baseline justify-between border-b border-[#25252C] pb-2.5">
                <span className="text-base font-medium text-[#F5F2EB] tabular-nums">
                  {formatEgp(selectedProduct.priceEgp)}
                </span>
                <span className="text-xs text-[#D4B475]">
                  {activePanelState.stock > 0
                    ? `${activePanelState.stock} in boutique`
                    : 'Out of Stock'}
                </span>
              </div>

              {/* Dress / Undress Model Button */}
              <button
                type="button"
                onClick={toggleWearSelected}
                data-testid="toggle-wear-model"
                className={`mt-3 flex h-9 w-full items-center justify-between border px-3 text-xs font-medium transition-colors ${
                  activePanelState.isWorn
                    ? 'border-[#D4B475] bg-[#221D15] text-[#F5F2EB]'
                    : 'border-[#2E2E36] bg-[#19191E] text-[#D8D3C8] hover:border-[#D4B475]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <UserCheck className="h-3.5 w-3.5 text-[#D4B475]" />
                  <span>
                    {activePanelState.isWorn
                      ? 'Wearing on 3D Model'
                      : 'Try On 3D Model'}
                  </span>
                </span>
                <span className="text-[11px] text-[#D4B475]">
                  {activePanelState.isWorn ? 'Remove' : 'Wear'}
                </span>
              </button>

              {selectedProduct.description && (
                <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[#A8A297]">
                  {selectedProduct.description}
                </p>
              )}

              {/* Color Selection */}
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-[#A8A297]">
                  <span>Color</span>
                  <span className="font-medium text-[#F5F2EB]">
                    {activePanelState.chosenColorName}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {activePanelState.colors.map((c) => {
                    const isActive = c.name === activePanelState.chosenColorName;
                    return (
                      <button
                        key={c.name}
                        type="button"
                        aria-label={`Select color ${c.name}`}
                        onClick={() =>
                          setSelectedColorById((prev) => ({
                            ...prev,
                            [selectedProduct.id]: c.name,
                          }))
                        }
                        className={`flex h-8 items-center gap-1.5 border px-2.5 text-xs transition-colors ${
                          isActive
                            ? 'border-[#D4B475] bg-[#1E1E24] text-[#F5F2EB]'
                            : 'border-[#2B2B33] bg-[#16161A] text-[#A8A297] hover:border-[#52525E] hover:text-[#F5F2EB]'
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-white/25"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span>{c.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Size Selection */}
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-[#A8A297]">
                  <span>Available Sizes</span>
                  <span>{selectedProduct.fabric?.split('·')[0]}</span>
                </div>
                <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                  {activePanelState.sizes.map((s) => {
                    const isSelected = s.size === activePanelState.chosenSize;
                    const disabled = s.stock <= 0;
                    return (
                      <button
                        key={s.size}
                        type="button"
                        disabled={disabled}
                        onClick={() =>
                          setSelectedSizeById((prev) => ({
                            ...prev,
                            [selectedProduct.id]: s.size,
                          }))
                        }
                        className={`h-9 border text-xs font-medium transition-colors ${
                          disabled
                            ? 'cursor-not-allowed border-[#222228] bg-[#111114] text-[#555350] line-through'
                            : isSelected
                              ? 'border-[#F5F2EB] bg-[#F5F2EB] text-[#09090B]'
                              : 'border-[#2B2B33] bg-[#16161A] text-[#F5F2EB] hover:border-[#D4B475]'
                        }`}
                      >
                        {s.size}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-1.5 border-t border-[#25252C] pt-2.5">
              {!studioPhotoMode && (
                <button
                  type="button"
                  onClick={() => setTurntable((t) => !t)}
                  className="flex h-8 w-full items-center justify-center gap-2 border border-[#2C2C34] bg-[#18181D] text-xs font-medium text-[#F5F2EB] hover:border-[#D4B475]/60"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>{turntable ? 'Pause Piece Spin' : 'Rotate Piece 360°'}</span>
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onViewProduct(selectedProduct.id)}
                  className="flex h-10 items-center justify-center gap-1.5 border border-[#363640] bg-[#18181D] px-3 text-xs font-medium text-[#F5F2EB] hover:border-[#D4B475]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>View Piece</span>
                </button>
                <button
                  type="button"
                  disabled={activePanelState.stock <= 0}
                  onClick={() =>
                    onAddToBag({
                      productId: selectedProduct.id,
                      sku: activePanelState.sku,
                      name: selectedProduct.name,
                      category: selectedProduct.category,
                      colorName: activePanelState.chosenColorName,
                      colorHex: activePanelState.chosenColorHex,
                      size: activePanelState.chosenSize,
                      quantity: 1,
                      unitPriceEgp: selectedProduct.priceEgp,
                      maxStock: activePanelState.stock,
                      imageUrl: selectedProduct.imageUrl,
                    })
                  }
                  className="flex h-10 items-center justify-center gap-1.5 bg-[#F5F2EB] px-3 text-xs font-medium text-[#09090B] transition-colors hover:bg-[#D4B475] disabled:cursor-not-allowed disabled:bg-[#3A3A42] disabled:text-[#8E8A82]"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>
                    {activePanelState.stock > 0 ? 'Add to Bag' : 'Out of Stock'}
                  </span>
                </button>
              </div>
            </div>
          </aside>
        )}

        {/* Collapsible Bottom Control Dock (Easy One-Tap Views & Dressing) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex flex-col items-center px-3">
          <button
            type="button"
            onClick={() => setDockOpen((o) => !o)}
            className="pointer-events-auto mb-1.5 border border-[#2C2C34] bg-[#121215]/95 px-3 py-1 text-[11px] font-medium text-[#A8A297] hover:text-[#F5F2EB]"
          >
            {dockOpen ? 'Hide Wardrobe Controls' : 'Show Wardrobe Controls'}
          </button>

          {dockOpen && (
            <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1 border border-[#2C2C34] bg-[#121215]/95 p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.07)]">
              {(
                [
                  { id: 'salon', label: 'Full Studio' },
                  { id: 'model', label: 'Fitting Model' },
                  { id: 'outerwear', label: 'Outerwear' },
                  { id: 'essentials', label: 'Shirts & Tees' },
                  { id: 'tailoring', label: 'Trousers' },
                ] as const
              ).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => {
                    if (cam.id !== 'model') setSelectedId(null);
                    setPreset(cam.id);
                  }}
                  className={`whitespace-nowrap shrink-0 px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    preset === cam.id && (!selectedId || cam.id === 'model')
                      ? 'bg-[#F5F2EB] text-[#09090B]'
                      : 'text-[#B4AEA4] hover:bg-[#202026] hover:text-[#F5F2EB]'
                  }`}
                >
                  {cam.label}
                </button>
              ))}

              <span
                aria-hidden="true"
                className="mx-1 hidden h-4 w-px bg-[#2A2A32] sm:inline-block"
              />

              {/* Quick Try-On Piece Selector */}
              <div className="flex max-w-full items-center gap-1 overflow-x-auto px-0.5">
                <Sparkles
                  className="ml-1 hidden h-3.5 w-3.5 shrink-0 text-[#D4B475] sm:inline-block"
                  aria-hidden="true"
                />
                {wardrobePieces.slice(0, 6).map((piece) => {
                  const worn = equippedIds.has(piece.id);
                  const selected = selectedId === piece.id;
                  return (
                    <button
                      key={piece.id}
                      type="button"
                      onClick={() => handleSelectProduct(piece.id)}
                      className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 px-2 py-1.5 text-xs transition-colors ${
                        selected
                          ? 'bg-[#D4B475] font-medium text-[#09090B]'
                          : worn
                            ? 'border border-[#D4B475]/50 bg-[#1D1B16] text-[#F5F2EB]'
                            : 'text-[#A8A297] hover:bg-[#202026] hover:text-[#F5F2EB]'
                      }`}
                    >
                      {worn && !selected && (
                        <Check className="h-3 w-3 text-[#D4B475]" aria-hidden="true" />
                      )}
                      <span>{piece.name.split(' ').slice(0, 2).join(' ')}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live 3D Human Outfit Strip — Effortless Layering & Full Look Bag Checkout */}
      <div className="border-t border-[#24242A] bg-[#0D0D10]">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-2.5 px-6 py-3.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium tracking-wide text-[#D4B475]">
              Dressed on 3D Model
            </span>
            {equippedProductsList.map((entry) => (
              <div
                key={entry.slot}
                className="flex items-center gap-1.5 border border-[#27272E] bg-[#141418] px-2.5 py-1 text-xs"
              >
                <span className="text-[11px] text-[#7F7A72]">{entry.label}:</span>
                {entry.product ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(entry.product!.id);
                        setPreset('model');
                      }}
                      className="flex items-center gap-1.5 font-medium text-[#F5F2EB] hover:text-[#D4B475]"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-white/25"
                        style={{ backgroundColor: entry.colorHex }}
                      />
                      <span>{entry.product.name.split(' ').slice(0, 2).join(' ')}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${entry.label} from model`}
                      onClick={() =>
                        setSlotOverrides((prev) => ({
                          ...prev,
                          [entry.slot]: null,
                        }))
                      }
                      className="ml-0.5 text-[#7F7A72] hover:text-[#F5F2EB]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </>
                ) : (
                  <span className="text-[#5E5B55]">None</span>
                )}
              </div>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setPreset('model')}
              className="whitespace-nowrap border border-[#2F2F37] bg-[#141418] px-3.5 py-2 text-xs font-medium text-[#F5F2EB] hover:border-[#D4B475]/60"
            >
              Inspect Model
            </button>
            <button
              type="button"
              disabled={wornCount === 0}
              onClick={handleAddFullLookToBag}
              data-testid="add-look-button"
              className="inline-flex items-center gap-2 whitespace-nowrap bg-[#D4B475] px-4 py-2 text-xs font-medium text-[#09090B] transition-colors hover:bg-[#E2C68C] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Add Look ({wornCount})</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
