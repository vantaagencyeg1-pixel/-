import { useState } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import {
  computeCartTotals,
  formatEgp,
  validateCheckoutForm,
  type CheckoutValidationErrors,
} from '../../lib/commerce';
import { submitWebsiteOrder } from '../../lib/storeService';
import type { CartItem, Order, PaymentMethod, StoreSettings } from '../../types/store';

const GOVERNORATES = [
  'Cairo',
  'Giza',
  'Alexandria',
  'New Cairo / Fifth Settlement',
  'Sheikh Zayed / 6th of October',
  'North Coast / Sahel',
  'Red Sea / El Gouna',
  'Other Governorate',
];

export interface CheckoutViewProps {
  items: CartItem[];
  settings: StoreSettings;
  onBackToCollection: () => void;
  onOrderCompleted: (order: Order) => void;
}

export function CheckoutView({
  items,
  settings,
  onBackToCollection,
  onOrderCompleted,
}: CheckoutViewProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [governorate, setGovernorate] = useState('Cairo');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [paymentMethod, setPaymentMethod] =
    useState<Extract<PaymentMethod, 'cod' | 'card_on_delivery' | 'instapay'>>('cod');

  const [errors, setErrors] = useState<CheckoutValidationErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const totals = computeCartTotals(items, settings, promoCode);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const validation = validateCheckoutForm({
      customerName,
      customerPhone,
      deliveryAddress,
      governorate,
    });
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSubmitting(true);
    try {
      const order = await submitWebsiteOrder({
        customerName,
        customerPhone,
        deliveryAddress,
        governorate,
        notes,
        items: items.map((i) => ({
          productId: i.productId,
          sku: i.sku,
          name: i.name,
          colorName: i.colorName,
          colorHex: i.colorHex,
          size: i.size,
          quantity: i.quantity,
          unitPriceEgp: i.unitPriceEgp,
          imageUrl: i.imageUrl,
        })),
        subtotalEgp: totals.subtotalEgp,
        discountEgp: totals.discountEgp,
        shippingEgp: totals.shippingEgp,
        totalEgp: totals.totalEgp,
        paymentMethod,
        reservationPolicy: settings.reservationPolicy,
      });
      setConfirmedOrder(order);
      onOrderCompleted(order);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to complete your order right now. Please verify stock availability.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div
        className="mx-auto w-full max-w-2xl px-6 py-16"
        data-testid="order-confirmation"
      >
        <div className="border border-[#2C2C34] bg-[#121215] p-8 shadow-[0_24px_60px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.06)] md:p-12">
          <div className="flex items-center gap-3 text-[#F5F2EB]">
            <CheckCircle2 className="h-6 w-6 text-[#D4B475]" />
            <span className="text-xs font-medium tracking-wide text-[#D4B475]">
              Order Confirmed
            </span>
          </div>

          <h1 className="font-display mt-3 text-3xl font-normal text-[#F5F2EB] md:text-4xl">
            Thank you, {confirmedOrder.customerName}
          </h1>
          <p className="mt-2 text-sm text-[#A8A297]">
            Order reference{' '}
            <span className="font-mono-tabular font-medium text-[#F5F2EB]">
              {confirmedOrder.orderNumber}
            </span>{' '}
            has been registered with our Zamalek boutique.
          </p>
          <p className="mt-2 text-xs text-[#D4B475]" dir="rtl">
            تم تسجيل طلبك بنجاح برقم {confirmedOrder.orderNumber}. سيتواصل معك فريق المتجر لتأكيد موعد التوصيل.
          </p>

          <dl className="mt-6 divide-y divide-[#24242A] border-y border-[#24242A] text-xs">
            <div className="flex justify-between py-3">
              <dt className="text-[#A8A297]">Delivery Address</dt>
              <dd className="text-right font-medium text-[#F5F2EB]">
                {confirmedOrder.deliveryAddress}, {confirmedOrder.governorate}
              </dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-[#A8A297]">Payment Method</dt>
              <dd className="text-right font-medium text-[#F5F2EB]">
                {confirmedOrder.paymentMethod === 'cod'
                  ? 'Cash on Delivery'
                  : confirmedOrder.paymentMethod === 'card_on_delivery'
                    ? 'Card on Delivery'
                    : 'InstaPay Transfer'}
              </dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-[#A8A297]">Total Amount</dt>
              <dd className="font-mono-tabular text-sm font-medium text-[#F5F2EB]">
                {formatEgp(confirmedOrder.totalEgp)}
              </dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={onBackToCollection}
            className="mt-8 h-11 bg-[#F5F2EB] px-6 text-xs font-medium text-[#09090B] transition-colors hover:bg-[#D4B475]"
          >
            Return to The Collection
          </button>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto w-full max-w-xl px-6 py-20 text-center">
        <h1 className="font-display text-3xl text-[#F5F2EB]">Your bag is empty</h1>
        <p className="mt-2 text-xs text-[#A8A297]">
          Add pieces from the collection before proceeding to checkout.
        </p>
        <button
          type="button"
          onClick={onBackToCollection}
          className="mt-6 h-11 bg-[#F5F2EB] px-6 text-xs font-medium text-[#09090B] hover:bg-[#D4B475]"
        >
          Browse Collection
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1160px] px-6 py-12">
      <button
        type="button"
        onClick={onBackToCollection}
        className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-[#A8A297] hover:text-[#F5F2EB]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Continue Shopping</span>
      </button>

      <h1 className="font-display text-3xl font-normal text-[#F5F2EB] md:text-4xl">
        Checkout
      </h1>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12"
      >
        <div className="space-y-6 lg:col-span-7">
          <div className="border border-[#27272E] bg-[#121215] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
            <h2 className="font-display text-2xl font-normal text-[#F5F2EB]">
              Customer & Delivery
            </h2>
            <p className="mt-1 text-xs text-[#D4B475]" dir="rtl">
              يرجى إدخال بيانات التوصيل بدقة لتأكيد الطلب.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="checkout-name"
                  className="block text-xs font-medium text-[#D8D3C8]"
                >
                  Full Name
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nadia Mansour"
                  className="mt-1.5 h-11 w-full border border-[#2C2C34] bg-[#0B0B0E] px-3 text-sm text-[#F5F2EB] placeholder:text-[#68645D] focus:border-[#D4B475] focus:outline-none"
                />
                {errors.customerName && (
                  <p className="mt-1 text-xs text-[#F28B82]">{errors.customerName}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-phone"
                  className="block text-xs font-medium text-[#D8D3C8]"
                >
                  Mobile Number
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="01012345678"
                  className="mt-1.5 h-11 w-full border border-[#2C2C34] bg-[#0B0B0E] px-3 text-sm text-[#F5F2EB] placeholder:text-[#68645D] focus:border-[#D4B475] focus:outline-none"
                />
                {errors.customerPhone && (
                  <p className="mt-1 text-xs text-[#F28B82]">{errors.customerPhone}</p>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="checkout-gov"
                  className="block text-xs font-medium text-[#D8D3C8]"
                >
                  Governorate / Area
                </label>
                <select
                  id="checkout-gov"
                  value={governorate}
                  onChange={(e) => setGovernorate(e.target.value)}
                  className="mt-1.5 h-11 w-full border border-[#2C2C34] bg-[#0B0B0E] px-3 text-sm text-[#F5F2EB] focus:border-[#D4B475] focus:outline-none"
                >
                  {GOVERNORATES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                {errors.governorate && (
                  <p className="mt-1 text-xs text-[#F28B82]">{errors.governorate}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-promo"
                  className="block text-xs font-medium text-[#D8D3C8]"
                >
                  Atelier Code (Optional)
                </label>
                <input
                  id="checkout-promo"
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder="ATELIER10"
                  className="mt-1.5 h-11 w-full border border-[#2C2C34] bg-[#0B0B0E] px-3 text-sm text-[#F5F2EB] placeholder:text-[#68645D] focus:border-[#D4B475] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4">
              <label
                htmlFor="checkout-address"
                className="block text-xs font-medium text-[#D8D3C8]"
              >
                Delivery Address
              </label>
              <input
                id="checkout-address"
                type="text"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="18 Brazil Street, Apt 4, Zamalek"
                className="mt-1.5 h-11 w-full border border-[#2C2C34] bg-[#0B0B0E] px-3 text-sm text-[#F5F2EB] placeholder:text-[#68645D] focus:border-[#D4B475] focus:outline-none"
              />
              {errors.deliveryAddress && (
                <p className="mt-1 text-xs text-[#F28B82]">{errors.deliveryAddress}</p>
              )}
            </div>

            <div className="mt-4">
              <label
                htmlFor="checkout-notes"
                className="block text-xs font-medium text-[#D8D3C8]"
              >
                Courier Notes (Optional)
              </label>
              <input
                id="checkout-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferred delivery window"
                className="mt-1.5 h-11 w-full border border-[#2C2C34] bg-[#0B0B0E] px-3 text-sm text-[#F5F2EB] placeholder:text-[#68645D] focus:border-[#D4B475] focus:outline-none"
              />
            </div>
          </div>

          {/* Payment Method */}
          <div className="border border-[#27272E] bg-[#121215] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
            <h2 className="font-display text-2xl font-normal text-[#F5F2EB]">
              Payment Method
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(
                [
                  { id: 'cod', title: 'Cash on Delivery', sub: 'الدفع نقداً عند الاستلام' },
                  { id: 'card_on_delivery', title: 'Card on Delivery', sub: 'ماكينة دفع عند الاستلام' },
                  { id: 'instapay', title: 'InstaPay', sub: 'تحويل انستاباي فوري' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id)}
                  className={`border p-4 text-left transition-colors ${
                    paymentMethod === m.id
                      ? 'border-[#D4B475] bg-[#1C1B17]'
                      : 'border-[#2C2C34] bg-[#0B0B0E] hover:border-[#52525E]'
                  }`}
                >
                  <p className="text-xs font-medium text-[#F5F2EB]">{m.title}</p>
                  <p className="mt-1 text-[11px] text-[#A8A297]" dir="rtl">
                    {m.sub}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Order Summary */}
        <aside className="lg:col-span-5">
          <div className="border border-[#27272E] bg-[#121215] p-6 shadow-[0_20px_50px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.06)]">
            <h2 className="font-display text-2xl font-normal text-[#F5F2EB]">
              Order Summary
            </h2>

            <ul className="mt-4 divide-y divide-[#24242A]">
              {items.map((item) => (
                <li key={item.sku} className="flex justify-between gap-4 py-3 text-xs">
                  <div>
                    <p className="font-medium text-[#F5F2EB]">{item.name}</p>
                    <p className="text-[#A8A297]">
                      {item.colorName} · {item.size} · Qty {item.quantity}
                    </p>
                  </div>
                  <span className="shrink-0 font-medium text-[#F5F2EB] tabular-nums">
                    {formatEgp(item.unitPriceEgp * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2 border-t border-[#24242A] pt-4 text-xs">
              <div className="flex justify-between text-[#A8A297]">
                <dt>Subtotal</dt>
                <dd className="tabular-nums">{formatEgp(totals.subtotalEgp)}</dd>
              </div>
              {totals.discountEgp > 0 && (
                <div className="flex justify-between text-[#D4B475]">
                  <dt>Atelier Discount</dt>
                  <dd className="tabular-nums">-{formatEgp(totals.discountEgp)}</dd>
                </div>
              )}
              <div className="flex justify-between text-[#A8A297]">
                <dt>Delivery</dt>
                <dd className="tabular-nums">
                  {totals.shippingEgp === 0
                    ? 'Complimentary'
                    : formatEgp(totals.shippingEgp)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#24242A] pt-3 text-sm font-medium text-[#F5F2EB]">
                <dt>Total</dt>
                <dd className="font-mono-tabular">{formatEgp(totals.totalEgp)}</dd>
              </div>
            </dl>

            {submitError && (
              <p className="mt-4 border border-[#7F3232] bg-[#261212] p-3 text-xs text-[#F28B82]">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 h-12 w-full bg-[#F5F2EB] text-xs font-medium tracking-wide text-[#09090B] transition-colors hover:bg-[#D4B475] disabled:opacity-60"
            >
              {submitting
                ? 'Confirming Order...'
                : `Confirm Order · ${formatEgp(totals.totalEgp)}`}
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
}
