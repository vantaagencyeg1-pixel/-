import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Calculator,
  ClipboardList,
  LayoutTemplate,
  LogOut,
  Package,
  ShieldCheck,
  ShoppingCart,
  Users,
} from 'lucide-react';
import { ADMIN_EMAIL, auth, logOut, signInWithGoogle } from '../../lib/firebase';
import {
  subscribeAdminBanners,
  subscribeAdminCollections,
  subscribeAdminCustomers,
  subscribeAdminLedger,
  subscribeAdminOrders,
  subscribeAdminProductInternals,
  subscribeAdminProducts,
} from '../../lib/storeService';
import { PosTerminal } from './PosTerminal';
import { CatalogManager } from './CatalogManager';
import { OrdersManager } from './OrdersManager';
import { AccountingView } from './AccountingView';
import { CmsManagerView, CustomersView } from './CmsAndCustomersView';
import type {
  Banner,
  Collection,
  Customer,
  LedgerEntry,
  Order,
  Product,
  ProductInternal,
  StoreSettings,
} from '../../types/store';

type AdminTab = 'pos' | 'catalog' | 'orders' | 'accounting' | 'cms' | 'customers';

export interface AdminPortalProps {
  user: User | null;
  authReady: boolean;
  settings: StoreSettings;
  onExitAdmin: () => void;
}

export function AdminPortal({
  user,
  authReady,
  settings,
  onExitAdmin,
}: AdminPortalProps) {
  const [tab, setTab] = useState<AdminTab>('pos');
  const [authError, setAuthError] = useState('');

  const [products, setProducts] = useState<Product[]>([]);
  const [internals, setInternals] = useState<ProductInternal[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);

  const isAuthorizedAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL,
  );

  useEffect(() => {
    if (!authReady || !isAuthorizedAdmin) return;
    const unsubs = [
      subscribeAdminProducts(setProducts),
      subscribeAdminProductInternals(setInternals),
      subscribeAdminOrders(setOrders),
      subscribeAdminLedger(setLedger),
      subscribeAdminCustomers(setCustomers),
      subscribeAdminCollections(setCollections),
      subscribeAdminBanners(setBanners),
    ];
    return () => unsubs.forEach((u) => u());
  }, [authReady, isAuthorizedAdmin]);

  const internalsMap = useMemo(
    () => new Map(internals.map((i) => [i.productId, i])),
    [internals],
  );

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in cancelled or failed.');
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F1EA] text-xs text-[#6B655D]">
        Verifying administrator session...
      </div>
    );
  }

  if (!user || !isAuthorizedAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F1EA] px-6">
        <div className="w-full max-w-md border border-[#D4CBB9] bg-white p-8 shadow-sm">
          <div className="flex items-center gap-2 text-xs text-[#6B655D]">
            <ShieldCheck className="h-4 w-4 text-[#1A1917]" />
            <span>Private Management System</span>
          </div>
          <h1 className="font-display mt-2 text-3xl font-normal text-[#1A1917]">
            STORE FLOW Admin & POS
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#524C44]">
            Sign in with the authorized store owner Google account ({ADMIN_EMAIL}) to manage live inventory, POS sales, accounting ledgers, 3D garment models, and customer orders.
          </p>

          {user && !isAuthorizedAdmin && (
            <div className="mt-4 border border-[#D8A7A7] bg-[#FDF2F2] p-3 text-xs text-[#9B2C2C]">
              Signed in as {user.email}, which does not have store administrator permissions.
            </div>
          )}

          {authError && (
            <div className="mt-4 border border-[#D8A7A7] bg-[#FDF2F2] p-3 text-xs text-[#9B2C2C]">
              {authError}
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2">
            <button
              type="button"
              onClick={handleSignIn}
              className="h-11 w-full bg-[#1A1917] text-xs font-medium text-white hover:bg-[#33302B]"
            >
              Sign in with Google
            </button>
            {user && (
              <button
                type="button"
                onClick={() => logOut()}
                className="h-10 w-full border border-[#D4CBB9] text-xs text-[#524C44]"
              >
                Sign out ({user.email})
              </button>
            )}
            <button
              type="button"
              onClick={onExitAdmin}
              className="mt-2 inline-flex h-10 items-center justify-center gap-2 text-xs text-[#6B655D] hover:text-[#1A1917]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Return to Public Storefront</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof ShoppingCart }> = [
    { id: 'pos', label: 'POS Terminal', icon: ShoppingCart },
    { id: 'catalog', label: 'Inventory & 3D Catalog', icon: Package },
    { id: 'orders', label: 'Orders', icon: ClipboardList },
    { id: 'accounting', label: 'Accounting Ledger', icon: Calculator },
    { id: 'cms', label: 'Storefront CMS', icon: LayoutTemplate },
    { id: 'customers', label: 'Customers', icon: Users },
  ];

  return (
    <div className="flex min-h-screen bg-[#F4F1EA] text-[#1A1917]">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-[#E2DFD8] bg-white p-5 md:flex">
        <div>
          <div className="border-b border-[#E5DEC9] pb-4">
            <span className="font-display text-2xl font-normal tracking-tight text-[#1A1917]">
              STORE FLOW
            </span>
            <p className="mt-0.5 text-[11px] text-[#736D65]">POS & Atelier Admin</p>
          </div>

          <nav className="mt-5 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#1A1917] text-white'
                      : 'text-[#524C44] hover:bg-[#F4F1EA] hover:text-[#1A1917]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-[#E5DEC9] pt-4 text-xs">
          <p className="truncate text-[11px] text-[#736D65]">{auth.currentUser?.email}</p>
          <button
            type="button"
            onClick={onExitAdmin}
            className="flex w-full items-center justify-center gap-2 border border-[#D4CBB9] py-2 text-xs font-medium text-[#1A1917] hover:bg-[#F4F1EA]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Public Storefront</span>
          </button>
          <button
            type="button"
            onClick={() => logOut()}
            className="flex w-full items-center justify-center gap-2 py-2 text-xs text-[#736D65] hover:text-[#1A1917]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Mobile Admin Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DFD8] bg-white px-6 py-3.5">
          <div className="flex items-center gap-2 text-xs text-[#736D65]">
            <span>Admin</span>
            <span>/</span>
            <span className="font-medium text-[#1A1917]">
              {navItems.find((n) => n.id === tab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <select
              aria-label="Admin section"
              value={tab}
              onChange={(e) => setTab(e.target.value as AdminTab)}
              className="h-9 border border-[#D4CBB9] px-2 text-xs"
            >
              {navItems.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onExitAdmin}
              className="border border-[#D4CBB9] px-3 py-1.5 text-xs"
            >
              Storefront
            </button>
          </div>
        </header>

        <main className="flex-1 p-6">
          {tab === 'pos' && (
            <PosTerminal products={products} internalsByProductId={internalsMap} />
          )}
          {tab === 'catalog' && (
            <CatalogManager
              products={products}
              collections={collections}
              internalsByProductId={internalsMap}
            />
          )}
          {tab === 'orders' && (
            <OrdersManager orders={orders} internalsByProductId={internalsMap} />
          )}
          {tab === 'accounting' && <AccountingView entries={ledger} />}
          {tab === 'cms' && (
            <CmsManagerView
              collections={collections}
              banners={banners}
              settings={settings}
            />
          )}
          {tab === 'customers' && <CustomersView customers={customers} />}
        </main>
      </div>
    </div>
  );
}
