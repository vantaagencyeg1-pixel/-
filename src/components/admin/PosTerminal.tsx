import { useMemo, useState } from 'react';
import { CheckCircle2, Minus, Plus, Search, Trash2 } from 'lucide-react';
import { formatEgp, getAvailableColorsForProduct, getAvailableSizesForColor } from '../../lib/commerce';
import { recordPosSale } from '../../lib/storeService';
import type { Order, OrderItem, Product, ProductInternal } from '../../types/store';

export interface PosTerminalProps {
  products: Product[];
  internalsByProductId: Map<string, ProductInternal>;
}

export function PosTerminal({ products, internalsByProductId }: PosTerminalProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [ticket, setTicket] = useState<OrderItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discountEgp, setDiscountEgp] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<'pos_cash' | 'pos_card' | 'instapay'>('pos_card');
  const [activeVariantPick, setActiveVariantPick] = useState<Product | null>(null);
  const [pickedColor, setPickedColor] = useState('');
  const [pickedSize, setPickedSize] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastSale, setLastSale] = useState<Order | null>(null);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.variants.some((v) => v.sku.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [products, categoryFilter, search]);

  const openVariantModal = (p: Product) => {
    const colors = getAvailableColorsForProduct(p);
    const firstColor = colors[0]?.name ?? '';
    const sizes = getAvailableSizesForColor(p, firstColor);
    const firstSize = sizes.find((s) => s.stock > 0)?.size ?? sizes[0]?.size ?? '';
    setPickedColor(firstColor);
    setPickedSize(firstSize);
    setActiveVariantPick(p);
  };

  const addVariantToTicket = () => {
    if (!activeVariantPick) return;
    const variant = activeVariantPick.variants.find(
      (v) => v.colorName === pickedColor && v.size === pickedSize,
    );
    if (!variant || variant.stock <= 0) return;

    setTicket((prev) => {
      const idx = prev.findIndex((i) => i.sku === variant.sku);
      if (idx !== -1) {
        const nextQty = Math.min(variant.stock, prev[idx].quantity + 1);
        return prev.map((item, i) => (i === idx ? { ...item, quantity: nextQty } : item));
      }
      return [
        ...prev,
        {
          productId: activeVariantPick.id,
          sku: variant.sku,
          name: activeVariantPick.name,
          colorName: variant.colorName,
          colorHex: variant.colorHex,
          size: variant.size,
          quantity: 1,
          unitPriceEgp: activeVariantPick.priceEgp,
          imageUrl: activeVariantPick.imageUrl,
        },
      ];
    });
    setActiveVariantPick(null);
    setLastSale(null);
  };

  const subtotal = ticket.reduce((s, i) => s + i.unitPriceEgp * i.quantity, 0);
  const total = Math.max(0, subtotal - Math.min(subtotal, Math.max(0, discountEgp)));

  const handleCheckout = async () => {
    if (ticket.length === 0) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      const order = await recordPosSale({
        customerName: customerName || 'Walk-in Guest',
        customerPhone: customerPhone || '01000000000',
        items: ticket,
        discountEgp,
        paymentMethod,
        internalsByProductId,
      });
      setLastSale(order);
      setTicket([]);
      setCustomerName('');
      setCustomerPhone('');
      setDiscountEgp(0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'POS transaction failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Garment Catalog Selector */}
      <div className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border border-[#E2DFD8] bg-white p-4">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#736D65]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Scan SKU or search garment..."
              className="h-10 w-full border border-[#D4CBB9] bg-[#FAF8F4] pl-9 pr-3 text-xs focus:border-[#1A1917] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {['All', 'Jackets', 'Shirts', 'T-Shirts', 'Pants', 'Accessories'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategoryFilter(c)}
                className={`px-3 py-1.5 text-xs font-medium ${
                  categoryFilter === c
                    ? 'bg-[#1A1917] text-white'
                    : 'bg-[#F3EFE8] text-[#524C44] hover:text-[#1A1917]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => openVariantModal(p)}
              className="flex flex-col justify-between border border-[#E2DFD8] bg-white p-3 text-left transition-colors hover:border-[#1A1917]"
            >
              <div>
                <div className="flex items-center justify-between text-[11px] text-[#736D65]">
                  <span className="font-mono-tabular">{p.sku}</span>
                  <span>{p.totalStock} in stock</span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-[#1A1917]">{p.name}</p>
              </div>
              <div className="mt-3 flex items-baseline justify-between border-t border-[#F0ECE3] pt-2">
                <span className="text-xs text-[#736D65]">{p.category}</span>
                <span className="font-mono-tabular text-xs font-semibold text-[#1A1917]">
                  {formatEgp(p.priceEgp)}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Right: POS Sale Ticket */}
      <div className="flex flex-col justify-between border border-[#E2DFD8] bg-white p-5 lg:col-span-5">
        <div>
          <div className="flex items-center justify-between border-b border-[#E5DEC9] pb-3">
            <h2 className="text-base font-semibold text-[#1A1917]">Boutique POS Ticket</h2>
            <span className="text-xs text-[#736D65]">Synced with Storefront</span>
          </div>

          {lastSale && (
            <div className="mt-4 flex items-center gap-2 border border-[#B8CBB2] bg-[#F2F7F0] p-3 text-xs text-[#3D5236]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Sale <strong>{lastSale.orderNumber}</strong> recorded ({formatEgp(lastSale.totalEgp)}). Stock updated live.
              </span>
            </div>
          )}

          {ticket.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#736D65]">
              Select a garment on the left to add variants to the POS ticket.
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-[#F0ECE3]">
              {ticket.map((item) => {
                const prod = products.find((p) => p.id === item.productId);
                const maxStock =
                  prod?.variants.find((v) => v.sku === item.sku)?.stock ?? item.quantity;
                return (
                  <li key={item.sku} className="flex items-center justify-between gap-3 py-3 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-[#1A1917]">{item.name}</p>
                      <p className="text-[#736D65]">
                        {item.colorName} · {item.size} · {item.sku}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 border border-[#DDD5C7]">
                      <button
                        type="button"
                        aria-label={`Decrease ${item.sku}`}
                        onClick={() =>
                          setTicket((prev) =>
                            prev
                              .map((i) =>
                                i.sku === item.sku ? { ...i, quantity: i.quantity - 1 } : i,
                              )
                              .filter((i) => i.quantity > 0),
                          )
                        }
                        className="flex h-7 w-7 items-center justify-center hover:bg-[#F3EFE8]"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center font-mono-tabular">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label={`Increase ${item.sku}`}
                        disabled={item.quantity >= maxStock}
                        onClick={() =>
                          setTicket((prev) =>
                            prev.map((i) =>
                              i.sku === item.sku
                                ? { ...i, quantity: Math.min(maxStock, i.quantity + 1) }
                                : i,
                            ),
                          )
                        }
                        className="flex h-7 w-7 items-center justify-center hover:bg-[#F3EFE8] disabled:opacity-40"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="w-20 text-right font-mono-tabular font-medium">
                      {formatEgp(item.unitPriceEgp * item.quantity)}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${item.sku}`}
                      onClick={() => setTicket((prev) => prev.filter((i) => i.sku !== item.sku))}
                      className="text-[#8A8275] hover:text-[#9B2C2C]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="mt-4 space-y-3 border-t border-[#E5DEC9] pt-4 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Customer Name (Optional)"
              className="h-9 border border-[#D4CBB9] px-2.5 text-xs focus:border-[#1A1917] focus:outline-none"
            />
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Mobile (Optional)"
              className="h-9 border border-[#D4CBB9] px-2.5 text-xs focus:border-[#1A1917] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-[#736D65]">Discount (EGP)</label>
              <input
                type="number"
                min={0}
                value={discountEgp}
                onChange={(e) => setDiscountEgp(Number(e.target.value) || 0)}
                className="mt-1 h-9 w-full border border-[#D4CBB9] px-2.5 font-mono-tabular text-xs focus:border-[#1A1917] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#736D65]">Payment Tender</label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as 'pos_cash' | 'pos_card' | 'instapay')
                }
                className="mt-1 h-9 w-full border border-[#D4CBB9] px-2 text-xs focus:border-[#1A1917] focus:outline-none"
              >
                <option value="pos_card">POS Card</option>
                <option value="pos_cash">Cash</option>
                <option value="instapay">InstaPay</option>
              </select>
            </div>
          </div>

          <div className="flex items-baseline justify-between border-t border-[#F0ECE3] pt-3 text-sm font-semibold text-[#1A1917]">
            <span>Total Due</span>
            <span className="font-mono-tabular text-base">{formatEgp(total)}</span>
          </div>

          {errorMsg && (
            <p className="border border-[#D8A7A7] bg-[#FDF2F2] p-2.5 text-xs text-[#9B2C2C]">
              {errorMsg}
            </p>
          )}

          <button
            type="button"
            disabled={ticket.length === 0 || submitting}
            onClick={handleCheckout}
            className="h-11 w-full bg-[#1A1917] text-xs font-medium text-white hover:bg-[#33302B] disabled:opacity-50"
          >
            {submitting ? 'Recording POS Sale...' : `Complete POS Sale · ${formatEgp(total)}`}
          </button>
        </div>
      </div>

      {/* Variant Picker Dialog */}
      {activeVariantPick && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md border border-[#D4CBB9] bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-[#1A1917]">
              {activeVariantPick.name}
            </h3>
            <p className="mt-1 text-xs text-[#736D65]">
              Select color and size to add to POS ticket
            </p>

            <div className="mt-4">
              <p className="text-xs font-medium text-[#4E4840]">Color</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {getAvailableColorsForProduct(activeVariantPick).map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => {
                      setPickedColor(c.name);
                      const sz = getAvailableSizesForColor(activeVariantPick, c.name);
                      setPickedSize(sz.find((s) => s.stock > 0)?.size ?? sz[0]?.size ?? '');
                    }}
                    className={`flex items-center gap-2 border px-3 py-1.5 text-xs ${
                      pickedColor === c.name
                        ? 'border-[#1A1917] bg-[#EFEAE0]'
                        : 'border-[#DDD5C7]'
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-black/15"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span>{c.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <p className="text-xs font-medium text-[#4E4840]">Size</p>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {getAvailableSizesForColor(activeVariantPick, pickedColor).map((s) => (
                  <button
                    key={s.size}
                    type="button"
                    disabled={s.stock <= 0}
                    onClick={() => setPickedSize(s.size)}
                    className={`border py-2 text-xs ${
                      s.stock <= 0
                        ? 'cursor-not-allowed bg-[#F4F0E8] text-[#B0A89B]'
                        : pickedSize === s.size
                          ? 'border-[#1A1917] bg-[#1A1917] text-white'
                          : 'border-[#DDD5C7] hover:border-[#1A1917]'
                    }`}
                  >
                    {s.size} ({s.stock})
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveVariantPick(null)}
                className="border border-[#D4CBB9] px-4 py-2 text-xs text-[#524C44]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={addVariantToTicket}
                className="bg-[#1A1917] px-5 py-2 text-xs font-medium text-white"
              >
                Add to Ticket
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
