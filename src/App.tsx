/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeView } from './components/storefront/HomeView';
import { CollectionView } from './components/storefront/CollectionView';
import { ProductDetailView } from './components/storefront/ProductDetailView';
import { BagDrawer } from './components/storefront/BagDrawer';
import { CheckoutView } from './components/storefront/CheckoutView';
import { ContactView } from './components/storefront/ContactView';
import { AdminPortal } from './components/admin/AdminPortal';
import { auth, testFirestoreConnection } from './lib/firebase';
import {
  subscribePublicBanners,
  subscribePublicCollections,
  subscribePublicProducts,
  subscribePublicSettings,
} from './lib/storeService';
import {
  SEED_BANNERS,
  SEED_COLLECTIONS,
  SEED_PRODUCTS,
  SEED_SETTINGS,
} from './data/seedCatalog';
import { planStockReservation } from './lib/commerce';
import type {
  Banner,
  CartItem,
  Collection,
  Order,
  Product,
  StoreSettings,
} from './types/store';

type AppRoute =
  | { page: 'home' }
  | { page: 'collection'; category?: string; newOnly?: boolean }
  | { page: 'product'; productId: string }
  | { page: 'checkout' }
  | { page: 'contact' }
  | { page: 'admin' };

const BAG_STORAGE_KEY = 'storeflow_bag_v1';

function parseLocationToRoute(): AppRoute {
  const params = new URLSearchParams(window.location.search);
  if (params.get('view') === 'admin' || window.location.hash === '#admin') {
    return { page: 'admin' };
  }
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  if (pathname === '/admin') return { page: 'admin' };
  if (pathname === '/collection') {
    return {
      page: 'collection',
      category: params.get('category') || 'All',
      newOnly: params.get('filter') === 'new',
    };
  }
  if (pathname === '/checkout') return { page: 'checkout' };
  if (pathname === '/contact') return { page: 'contact' };
  if (pathname.startsWith('/product/')) {
    const productId = decodeURIComponent(pathname.slice('/product/'.length));
    if (productId) return { page: 'product', productId };
  }
  return { page: 'home' };
}

function loadSavedBag(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(BAG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
  } catch {
    return [];
  }
}

function StoreFlowShell() {
  const [route, setRoute] = useState<AppRoute>(() => parseLocationToRoute());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [fromCloud, setFromCloud] = useState(false);
  const [collections, setCollections] = useState<Collection[]>(SEED_COLLECTIONS);
  const [banners, setBanners] = useState<Banner[]>(SEED_BANNERS);
  const [settings, setSettings] = useState<StoreSettings>(SEED_SETTINGS);

  const [bagItems, setBagItems] = useState<CartItem[]>(() => loadSavedBag());
  const [bagOpen, setBagOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    void testFirestoreConnection();
    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    const unsubs = [
      subscribePublicProducts((items, cloud) => {
        setProducts(items);
        setFromCloud(cloud);
      }),
      subscribePublicCollections(setCollections),
      subscribePublicBanners(setBanners),
      subscribePublicSettings(setSettings),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(parseLocationToRoute());
      setMobileMenuOpen(false);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(bagItems));
    } catch {
      // ignore storage quota errors
    }
  }, [bagItems]);

  // Synchronize bag items with live product prices & stock availability
  const syncedBagItems = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    return bagItems
      .map((item) => {
        const liveProduct = byId.get(item.productId);
        if (!liveProduct || !liveProduct.published) return item;
        const liveVariant = liveProduct.variants.find((v) => v.sku === item.sku);
        const liveMax = liveVariant ? liveVariant.stock : item.maxStock;
        return {
          ...item,
          unitPriceEgp: liveProduct.priceEgp,
          maxStock: liveMax,
          quantity: liveMax > 0 ? Math.min(item.quantity, liveMax) : item.quantity,
        };
      })
      .filter((item) => item.quantity > 0);
  }, [bagItems, products]);

  const navigate = useCallback((next: AppRoute, path: string) => {
    setRoute(next);
    setMobileMenuOpen(false);
    setBagOpen(false);
    if (window.location.pathname + window.location.search !== path) {
      window.history.pushState({}, '', path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleAddToBag = useCallback((incoming: CartItem) => {
    if (incoming.maxStock <= 0) return;
    setBagItems((prev) => {
      const existing = prev.find((i) => i.sku === incoming.sku);
      if (existing) {
        return prev.map((i) =>
          i.sku === incoming.sku
            ? {
                ...i,
                maxStock: incoming.maxStock,
                unitPriceEgp: incoming.unitPriceEgp,
                quantity: Math.min(incoming.maxStock, i.quantity + incoming.quantity),
              }
            : i,
        );
      }
      return [...prev, incoming];
    });
    setBagOpen(true);
  }, []);

  const handleUpdateQty = useCallback((sku: string, delta: number) => {
    setBagItems((prev) =>
      prev
        .map((item) => {
          if (item.sku !== sku) return item;
          const nextQty = Math.min(item.maxStock, item.quantity + delta);
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0),
    );
  }, []);

  const handleRemoveItem = useCallback((sku: string) => {
    setBagItems((prev) => prev.filter((item) => item.sku !== sku));
  }, []);

  const handleOrderCompleted = useCallback(
    (order: Order) => {
      setBagItems([]);
      if (!fromCloud && settings.reservationPolicy === 'reserve_on_checkout') {
        try {
          const map = new Map(products.map((p) => [p.id, p]));
          const plans = planStockReservation(map, order.items);
          const byId = new Map(plans.map((pl) => [pl.productId, pl]));
          setProducts((prev) =>
            prev.map((p) => {
              const plan = byId.get(p.id);
              if (!plan) return p;
              return {
                ...p,
                variants: plan.updatedVariants,
                totalStock: plan.updatedTotalStock,
              };
            }),
          );
        } catch {
          // ignore fallback local deduction failure
        }
      }
    },
    [fromCloud, products, settings.reservationPolicy],
  );

  const bagCount = useMemo(
    () => syncedBagItems.reduce((sum, item) => sum + item.quantity, 0),
    [syncedBagItems],
  );

  const visibleProducts = useMemo(() => {
    if (route.page === 'collection' && route.newOnly) {
      return products.filter((p) => p.isNewArrival);
    }
    return products;
  }, [products, route]);

  if (route.page === 'admin') {
    return (
      <AdminPortal
        user={user}
        authReady={authReady}
        settings={settings}
        onExitAdmin={() => navigate({ page: 'home' }, '/')}
      />
    );
  }

  const activeProduct =
    route.page === 'product'
      ? products.find((p) => p.id === route.productId) ?? products[0]
      : null;

  return (
    <div className="flex min-h-screen flex-col bg-[#09090B] text-[#F5F2EB]">
      {/* Storefront Header — Top Bar Contract: 3 zones, gap-8, single-line */}
      <header className="sticky top-0 z-40 border-b border-[#24242A] bg-[#09090B]/95 shadow-[0_8px_30px_rgba(0,0,0,0.45)]">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate({ page: 'home' }, '/')}
            className="font-display whitespace-nowrap shrink-0 text-2xl font-normal tracking-tight text-[#F5F2EB] transition-colors hover:text-[#D4B475]"
          >
            STORE FLOW
          </button>

          {/* Zone 2: Single-line Navigation */}
          <nav
            aria-label="Primary Storefront Navigation"
            className="hidden items-center gap-8 md:flex"
          >
            <button
              type="button"
              onClick={() => navigate({ page: 'home' }, '/')}
              className={`whitespace-nowrap shrink-0 text-xs font-medium tracking-wide transition-colors ${
                route.page === 'home'
                  ? 'text-[#F5F2EB] underline decoration-[#D4B475] underline-offset-4'
                  : 'text-[#A8A297] hover:text-[#F5F2EB]'
              }`}
            >
              Wardrobe
            </button>
            <button
              type="button"
              onClick={() =>
                navigate({ page: 'collection', category: 'All' }, '/collection')
              }
              className={`whitespace-nowrap shrink-0 text-xs font-medium tracking-wide transition-colors ${
                route.page === 'collection' && !route.newOnly
                  ? 'text-[#F5F2EB] underline decoration-[#D4B475] underline-offset-4'
                  : 'text-[#A8A297] hover:text-[#F5F2EB]'
              }`}
            >
              Collection
            </button>
            <button
              type="button"
              onClick={() =>
                navigate(
                  { page: 'collection', category: 'All', newOnly: true },
                  '/collection?filter=new',
                )
              }
              className={`whitespace-nowrap shrink-0 text-xs font-medium tracking-wide transition-colors ${
                route.page === 'collection' && route.newOnly
                  ? 'text-[#F5F2EB] underline decoration-[#D4B475] underline-offset-4'
                  : 'text-[#A8A297] hover:text-[#F5F2EB]'
              }`}
            >
              New In
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'contact' }, '/contact')}
              className={`whitespace-nowrap shrink-0 text-xs font-medium tracking-wide transition-colors ${
                route.page === 'contact'
                  ? 'text-[#F5F2EB] underline decoration-[#D4B475] underline-offset-4'
                  : 'text-[#A8A297] hover:text-[#F5F2EB]'
              }`}
            >
              Contact
            </button>
          </nav>

          {/* Zone 3: Primary CTA (+ mobile drawer toggle) */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              data-testid="bag-button"
              className="inline-flex h-10 whitespace-nowrap shrink-0 items-center gap-2 border border-[#F5F2EB] bg-[#F5F2EB] px-4 text-xs font-medium text-[#09090B] transition-colors hover:border-[#D4B475] hover:bg-[#D4B475]"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-nums">Bag ({bagCount})</span>
            </button>

            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="flex h-10 w-10 items-center justify-center border border-[#2C2C34] bg-[#141418] text-[#F5F2EB] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#24242A] bg-[#121215] px-6 py-4 md:hidden">
            <nav className="flex flex-col gap-3 text-sm">
              <button
                type="button"
                onClick={() => navigate({ page: 'home' }, '/')}
                className="py-1.5 text-left font-medium text-[#F5F2EB]"
              >
                Wardrobe
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate({ page: 'collection', category: 'All' }, '/collection')
                }
                className="py-1.5 text-left font-medium text-[#F5F2EB]"
              >
                The Collection
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate(
                    { page: 'collection', category: 'All', newOnly: true },
                    '/collection?filter=new',
                  )
                }
                className="py-1.5 text-left font-medium text-[#F5F2EB]"
              >
                New In
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'contact' }, '/contact')}
                className="py-1.5 text-left font-medium text-[#F5F2EB]"
              >
                Contact Atelier
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'admin' }, '/admin')}
                className="border-t border-[#24242A] pt-3 text-left text-xs text-[#A8A297]"
              >
                POS & Admin Portal
              </button>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {route.page === 'home' && (
          <HomeView
            products={products}
            collections={collections}
            banners={banners}
            onAddToBag={handleAddToBag}
            onViewProduct={(productId) =>
              navigate(
                { page: 'product', productId },
                `/product/${encodeURIComponent(productId)}`,
              )
            }
            onNavigateCollection={(category = 'All') =>
              navigate(
                { page: 'collection', category },
                category === 'All'
                  ? '/collection'
                  : `/collection?category=${encodeURIComponent(category)}`,
              )
            }
            onNavigateContact={() => navigate({ page: 'contact' }, '/contact')}
          />
        )}

        {route.page === 'collection' && (
          <CollectionView
            key={`${route.category ?? 'All'}-${route.newOnly ? 'new' : 'all'}`}
            products={visibleProducts}
            initialCategory={route.category || 'All'}
            onSelectProduct={(productId) =>
              navigate(
                { page: 'product', productId },
                `/product/${encodeURIComponent(productId)}`,
              )
            }
          />
        )}

        {route.page === 'product' && activeProduct && (
          <ProductDetailView
            key={activeProduct.id}
            product={activeProduct}
            onBack={() =>
              navigate({ page: 'collection', category: 'All' }, '/collection')
            }
            onAddToBag={handleAddToBag}
          />
        )}

        {route.page === 'checkout' && (
          <CheckoutView
            items={syncedBagItems}
            settings={settings}
            onBackToCollection={() =>
              navigate({ page: 'collection', category: 'All' }, '/collection')
            }
            onOrderCompleted={handleOrderCompleted}
          />
        )}

        {route.page === 'contact' && <ContactView settings={settings} />}
      </main>

      {/* Editorial Glossy Obsidian Footer */}
      <footer className="border-t border-[#24242A] bg-[#0D0D10] text-[#A8A297]">
        <div className="mx-auto grid max-w-[1240px] grid-cols-1 gap-10 px-6 py-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <span className="font-display text-2xl font-normal text-[#F5F2EB]">
              STORE FLOW
            </span>
            <p className="mt-2 max-w-sm text-xs leading-relaxed text-[#A8A297]">
              Contemporary tailoring and curated wardrobe essentials. Every garment is synced in real time with our Zamalek boutique floor.
            </p>
            <p className="mt-2 text-xs text-[#D4B475]" dir="rtl">
              أتيليه القاهرة · ١٨ شارع البرازيل، الزمالك
            </p>
          </div>

          <div className="space-y-2 text-xs md:col-span-3">
            <p className="font-medium text-[#F5F2EB]">Wardrobe</p>
            <div className="flex flex-col items-start gap-1.5">
              <button
                type="button"
                onClick={() =>
                  navigate({ page: 'collection', category: 'Jackets' }, '/collection?category=Jackets')
                }
                className="hover:text-[#F5F2EB]"
              >
                Jackets & Coats
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate({ page: 'collection', category: 'Shirts' }, '/collection?category=Shirts')
                }
                className="hover:text-[#F5F2EB]"
              >
                Shirts
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate({ page: 'collection', category: 'Pants' }, '/collection?category=Pants')
                }
                className="hover:text-[#F5F2EB]"
              >
                Trousers
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate({ page: 'collection', category: 'Accessories' }, '/collection?category=Accessories')
                }
                className="hover:text-[#F5F2EB]"
              >
                Accessories
              </button>
            </div>
          </div>

          <div className="space-y-2 text-xs md:col-span-4">
            <p className="font-medium text-[#F5F2EB]">Atelier & Operations</p>
            <p>{settings.storeAddress || '18 Brazil Street, Zamalek, Cairo'}</p>
            <p className="font-mono-tabular text-[#D8D3C8]">
              {settings.whatsappNumber || '+20 100 482 9100'}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => navigate({ page: 'contact' }, '/contact')}
                className="underline decoration-[#4A4842] underline-offset-4 hover:text-[#F5F2EB] hover:decoration-[#D4B475]"
              >
                Client Concierge
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'admin' }, '/admin')}
                data-testid="footer-admin-link"
                className="underline decoration-[#4A4842] underline-offset-4 hover:text-[#F5F2EB] hover:decoration-[#D4B475]"
              >
                POS & Admin Portal
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Shopping Bag Drawer */}
      <BagDrawer
        open={bagOpen}
        items={syncedBagItems}
        settings={settings}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onCheckout={() => navigate({ page: 'checkout' }, '/checkout')}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreFlowShell />
    </ErrorBoundary>
  );
}
