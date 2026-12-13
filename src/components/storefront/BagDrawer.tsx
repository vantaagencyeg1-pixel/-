import { Minus, Plus, Trash2, X } from 'lucide-react';
import { computeCartTotals, formatEgp } from '../../lib/commerce';
import type { CartItem, StoreSettings } from '../../types/store';

export interface BagDrawerProps {
  open: boolean;
  items: CartItem[];
  settings: StoreSettings;
  onClose: () => void;
  onUpdateQty: (sku: string, delta: number) => void;
  onRemoveItem: (sku: string) => void;
  onCheckout: () => void;
}

export function BagDrawer({
  open,
  items,
  settings,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}: BagDrawerProps) {
  if (!open) return null;

  const totals = computeCartTotals(items, settings);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-label="Your Bag"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#2C2C34] bg-[#111114] shadow-[0_24px_60px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div className="flex items-center justify-between border-b border-[#24242A] px-6 py-5">
          <div>
            <h2 className="font-display text-2xl font-normal text-[#F5F2EB]">
              Your Bag
            </h2>
            <p className="text-xs text-[#D4B475]">
              {items.reduce((s, i) => s + i.quantity, 0)} pieces selected
            </p>
          </div>
          <button
            type="button"
            aria-label="Close bag"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center border border-[#2C2C34] bg-[#18181D] text-[#F5F2EB] hover:border-[#D4B475]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="font-display text-2xl text-[#F5F2EB]">
                Your bag is empty.
              </p>
              <p className="mt-2 max-w-xs text-xs leading-relaxed text-[#A8A297]">
                Select any garment from the 3D Virtual Wardrobe or dress the fitting model to build your look.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#24242A]">
              {items.map((item) => (
                <li key={item.sku} className="flex gap-4 py-4">
                  <div className="h-24 w-20 shrink-0 overflow-hidden border border-[#2C2C34] bg-[#18181D]">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] text-[#A8A297]">
                        {item.category}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-[#F5F2EB]">
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-xs text-[#A8A297]">
                          {item.colorName} · Size {item.size}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => onRemoveItem(item.sku)}
                        className="p-1 text-[#7D786F] hover:text-[#F5F2EB]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center border border-[#2C2C34] bg-[#18181D]">
                        <button
                          type="button"
                          aria-label={`Decrease quantity for ${item.name}`}
                          onClick={() => onUpdateQty(item.sku, -1)}
                          className="flex h-8 w-8 items-center justify-center text-[#F5F2EB] hover:bg-[#222229]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-8 text-center text-xs font-medium text-[#F5F2EB] tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase quantity for ${item.name}`}
                          disabled={item.quantity >= item.maxStock}
                          onClick={() => onUpdateQty(item.sku, 1)}
                          className="flex h-8 w-8 items-center justify-center text-[#F5F2EB] hover:bg-[#222229] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-sm font-medium text-[#F5F2EB] tabular-nums">
                        {formatEgp(item.unitPriceEgp * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[#24242A] bg-[#0D0D10] px-6 py-5">
            <div className="flex items-center justify-between text-xs text-[#A8A297]">
              <span>Subtotal</span>
              <span className="text-sm font-medium text-[#F5F2EB] tabular-nums">
                {formatEgp(totals.subtotalEgp)}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-[#A8A297]">
              <span>Courier Delivery</span>
              <span className="tabular-nums text-[#D4B475]">
                {totals.shippingEgp === 0
                  ? 'Complimentary'
                  : formatEgp(totals.shippingEgp)}
              </span>
            </div>
            {totals.freeShippingRemainingEgp > 0 && (
              <p className="mt-2 text-[11px] text-[#A8A297]">
                Add {formatEgp(totals.freeShippingRemainingEgp)} more for complimentary Cairo & Egypt delivery.
              </p>
            )}

            <button
              type="button"
              onClick={onCheckout}
              className="mt-4 h-12 w-full bg-[#F5F2EB] text-xs font-medium tracking-wide text-[#09090B] transition-colors hover:bg-[#D4B475]"
            >
              Checkout · {formatEgp(totals.totalEgp)}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
