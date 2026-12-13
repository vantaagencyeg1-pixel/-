import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { ProductCard } from './ProductCard';
import type { GarmentCategory, Product } from '../../types/store';

const CATEGORIES: Array<'All' | GarmentCategory> = [
  'All',
  'Shirts',
  'T-Shirts',
  'Pants',
  'Jackets',
  'Accessories',
];

export interface CollectionViewProps {
  products: Product[];
  initialCategory?: string;
  onSelectProduct: (productId: string) => void;
}

export function CollectionView({
  products,
  initialCategory = 'All',
  onSelectProduct,
}: CollectionViewProps) {
  const [category, setCategory] = useState<string>(initialCategory);
  const [sizeFilter, setSizeFilter] = useState<string>('All');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');

  const allSizes = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      for (const v of p.variants) {
        set.add(v.size);
      }
    }
    return ['All', ...Array.from(set)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    let list = products.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (inStockOnly && p.totalStock <= 0) return false;
      if (
        sizeFilter !== 'All' &&
        !p.variants.some((v) => v.size === sizeFilter && v.stock > 0)
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matches =
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.fabric?.toLowerCase().includes(q) ?? false);
        if (!matches) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      list = [...list].sort((a, b) => a.priceEgp - b.priceEgp);
    } else if (sortBy === 'price_desc') {
      list = [...list].sort((a, b) => b.priceEgp - a.priceEgp);
    } else {
      list = [...list].sort((a, b) => a.sortOrder - b.sortOrder);
    }
    return list;
  }, [products, category, inStockOnly, sizeFilter, searchQuery, sortBy]);

  return (
    <div className="mx-auto w-full max-w-[1240px] px-6 py-12 md:py-16">
      <div className="border-b border-[#24242A] pb-6">
        <p className="text-xs tracking-wide text-[#D4B475]">
          Live Boutique Inventory
        </p>
        <h1 className="font-display mt-1 text-4xl font-normal text-[#F5F2EB] md:text-5xl">
          The Collection
        </h1>
      </div>

      {/* Category Tabs & Filters */}
      <div className="mt-6 flex flex-col gap-4 border-b border-[#24242A] pb-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 border border-[#27272E] bg-[#121215] p-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`whitespace-nowrap shrink-0 px-3.5 py-2 text-xs font-medium transition-colors ${
                category === cat
                  ? 'bg-[#F5F2EB] text-[#09090B]'
                  : 'text-[#A8A297] hover:text-[#F5F2EB]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A8A297]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search garments"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pieces..."
              className="h-9 w-44 border border-[#2C2C34] bg-[#141418] pl-8 pr-3 text-xs text-[#F5F2EB] placeholder:text-[#7D786F] focus:border-[#D4B475] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by size"
            value={sizeFilter}
            onChange={(e) => setSizeFilter(e.target.value)}
            className="h-9 border border-[#2C2C34] bg-[#141418] px-3 text-xs text-[#F5F2EB] focus:border-[#D4B475] focus:outline-none"
          >
            {allSizes.map((sz) => (
              <option key={sz} value={sz}>
                {sz === 'All' ? 'All Sizes' : `Size ${sz}`}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')
            }
            className="h-9 border border-[#2C2C34] bg-[#141418] px-3 text-xs text-[#F5F2EB] focus:border-[#D4B475] focus:outline-none"
          >
            <option value="featured">Curated Order</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>

          <label className="flex h-9 cursor-pointer items-center gap-2 border border-[#2C2C34] bg-[#141418] px-3 text-xs text-[#F5F2EB]">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="accent-[#D4B475]"
            />
            <span className="whitespace-nowrap">In Stock</span>
          </label>
        </div>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="my-16 border border-[#27272E] bg-[#121215] p-12 text-center">
          <p className="font-display text-2xl text-[#F5F2EB]">
            No garments match the active filters.
          </p>
          <p className="mt-2 text-xs text-[#A8A297]">
            Clear your size or category filter to view all available pieces.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setSizeFilter('All');
              setInStockOnly(false);
              setSearchQuery('');
            }}
            className="mt-5 bg-[#F5F2EB] px-5 py-2.5 text-xs font-medium text-[#09090B] hover:bg-[#D4B475]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onSelect={onSelectProduct}
            />
          ))}
        </div>
      )}
    </div>
  );
}
