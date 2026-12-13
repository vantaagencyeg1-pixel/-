import { ArrowRight } from 'lucide-react';
import { WardrobeHero } from './WardrobeHero';
import { ProductCard } from './ProductCard';
import type { Banner, CartItem, Collection, Product } from '../../types/store';

export interface HomeViewProps {
  products: Product[];
  collections: Collection[];
  banners: Banner[];
  onAddToBag: (item: CartItem) => void;
  onViewProduct: (productId: string) => void;
  onNavigateCollection: (category?: string) => void;
  onNavigateContact: () => void;
}

export function HomeView({
  products,
  collections,
  banners,
  onAddToBag,
  onViewProduct,
  onNavigateCollection,
  onNavigateContact,
}: HomeViewProps) {
  const heroBanner = banners.find((b) => b.placement === 'hero');
  const editorialBanner = banners.find((b) => b.placement === 'editorial');

  const newArrivals = products.filter((p) => p.isNewArrival).slice(0, 3);
  const selectedPieces = products
    .filter((p) => p.featured || !p.isNewArrival)
    .slice(0, 3);
  const featuredCollection = collections[0];

  return (
    <div className="flex flex-col bg-[#09090B]">
      {/* 1. Immersive 3D Virtual Wardrobe + Human Model Fitting Salon */}
      <WardrobeHero
        products={products}
        heroBanner={heroBanner}
        onAddToBag={onAddToBag}
        onViewProduct={onViewProduct}
        onExploreCollection={() => onNavigateCollection('All')}
      />

      {/* 2. New In */}
      <section className="mx-auto w-full max-w-[1240px] px-6 py-16 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#24242A] pb-5">
          <div>
            <p className="text-xs tracking-wide text-[#D4B475]">
              Seasonal Arrivals
            </p>
            <h2 className="font-display mt-1 text-3xl font-normal text-[#F5F2EB] md:text-4xl">
              New In
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateCollection('All')}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#F5F2EB] underline decoration-[#4A4842] underline-offset-4 hover:text-[#D4B475] hover:decoration-[#D4B475]"
          >
            <span>The Collection</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {newArrivals.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onSelect={onViewProduct}
            />
          ))}
        </div>
      </section>

      {/* 3. Featured Collection & Atelier Story */}
      <section className="border-y border-[#24242A] bg-[#0E0E11]">
        <div className="mx-auto grid w-full max-w-[1240px] grid-cols-1 items-stretch gap-10 px-6 py-16 lg:grid-cols-12 lg:py-20">
          <div className="overflow-hidden border border-[#2C2C34] bg-[#141418] shadow-[0_20px_50px_rgba(0,0,0,0.55)] lg:col-span-7">
            <img
              src={
                editorialBanner?.imageUrl ||
                '/src/assets/images/hero_wardrobe_backdrop_1797123105680.jpg'
              }
              alt="STORE FLOW Atelier Salon"
              referrerPolicy="no-referrer"
              className="h-full min-h-[320px] w-full object-cover opacity-90"
            />
          </div>

          <div className="flex flex-col justify-center lg:col-span-5 lg:pl-4">
            <p className="text-xs tracking-wide text-[#D4B475]">
              Featured Collection · {featuredCollection?.season || 'AW26'}
            </p>
            <h2 className="font-display mt-2 text-3xl font-normal text-[#F5F2EB] text-balance md:text-4xl">
              {featuredCollection?.name || 'Autumn Atelier'}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#A8A297]">
              {editorialBanner?.subtitle ||
                featuredCollection?.description ||
                'Tailored silhouettes crafted in small batches using Italian virgin wool, Egyptian extra-long staple cotton, and full-grain calfskin.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigateCollection('Jackets')}
                className="whitespace-nowrap shrink-0 bg-[#F5F2EB] px-5 py-2.5 text-xs font-medium text-[#09090B] transition-colors hover:bg-[#D4B475]"
              >
                Explore Outerwear
              </button>
              <button
                type="button"
                onClick={onNavigateContact}
                className="whitespace-nowrap shrink-0 border border-[#34343D] bg-[#141418] px-5 py-2.5 text-xs font-medium text-[#F5F2EB] transition-colors hover:border-[#D4B475]"
              >
                Visit Zamalek Atelier
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Selected Pieces */}
      <section className="mx-auto w-full max-w-[1240px] px-6 py-16 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#24242A] pb-5">
          <div>
            <p className="text-xs tracking-wide text-[#D4B475]">
              Curated Wardrobe Essentials
            </p>
            <h2 className="font-display mt-1 text-3xl font-normal text-[#F5F2EB] md:text-4xl">
              Selected Pieces
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateCollection('All')}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#F5F2EB] underline decoration-[#4A4842] underline-offset-4 hover:text-[#D4B475] hover:decoration-[#D4B475]"
          >
            <span>View Full Wardrobe</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {selectedPieces.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onSelect={onViewProduct}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
