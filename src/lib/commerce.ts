import type {
  CartItem,
  GarmentVariant,
  LedgerEntry,
  Order,
  OrderItem,
  OrderStatus,
  PaymentStatus,
  Product,
  ProductInternal,
  StoreSettings,
} from '../types/store';

export function formatEgp(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `EGP ${safe.toLocaleString('en-EG')}`;
}

export function computeTotalStock(variants: GarmentVariant[]): number {
  return variants.reduce((sum, v) => sum + Math.max(0, Math.floor(v.stock)), 0);
}

export function getVariantStock(
  product: Pick<Product, 'variants'>,
  colorName: string,
  size: string,
): number {
  const found = product.variants.find(
    (v) => v.colorName === colorName && v.size === size,
  );
  return found ? Math.max(0, found.stock) : 0;
}

export function getAvailableColorsForProduct(
  product: Pick<Product, 'variants' | 'colors'>,
): Array<{ name: string; hex: string; inStock: boolean }> {
  const map = new Map<string, { name: string; hex: string; inStock: boolean }>();
  for (const v of product.variants) {
    const existing = map.get(v.colorName);
    if (!existing) {
      map.set(v.colorName, {
        name: v.colorName,
        hex: v.colorHex,
        inStock: v.stock > 0,
      });
    } else if (v.stock > 0) {
      existing.inStock = true;
    }
  }
  return Array.from(map.values());
}

export function getAvailableSizesForColor(
  product: Pick<Product, 'variants'>,
  colorName: string,
): Array<{ size: string; stock: number; sku: string }> {
  return product.variants
    .filter((v) => v.colorName === colorName)
    .map((v) => ({
      size: v.size,
      stock: Math.max(0, v.stock),
      sku: v.sku,
    }));
}

export interface CartTotals {
  subtotalEgp: number;
  discountEgp: number;
  shippingEgp: number;
  totalEgp: number;
  freeShippingRemainingEgp: number;
}

export function computeCartTotals(
  items: Pick<CartItem, 'unitPriceEgp' | 'quantity'>[],
  settings: Pick<StoreSettings, 'freeShippingThresholdEgp' | 'shippingFeeEgp'>,
  promoCodeOrDiscount?: string | number,
): CartTotals {
  const subtotalEgp = Math.max(
    0,
    Math.round(
      items.reduce((sum, item) => sum + item.unitPriceEgp * item.quantity, 0),
    ),
  );

  let discountEgp = 0;
  if (typeof promoCodeOrDiscount === 'number') {
    discountEgp = Math.min(subtotalEgp, Math.max(0, Math.round(promoCodeOrDiscount)));
  } else if (typeof promoCodeOrDiscount === 'string') {
    const code = promoCodeOrDiscount.trim().toUpperCase();
    if (code === 'ATELIER10') {
      discountEgp = Math.round(subtotalEgp * 0.1);
    } else if (code === 'FLOW500' && subtotalEgp >= 3000) {
      discountEgp = 500;
    }
  }

  const afterDiscount = Math.max(0, subtotalEgp - discountEgp);
  const threshold = Math.max(0, settings.freeShippingThresholdEgp);
  const shippingEgp =
    afterDiscount === 0 || afterDiscount >= threshold
      ? 0
      : Math.max(0, settings.shippingFeeEgp);

  return {
    subtotalEgp,
    discountEgp,
    shippingEgp,
    totalEgp: afterDiscount + shippingEgp,
    freeShippingRemainingEgp: Math.max(0, threshold - afterDiscount),
  };
}

export interface StockUpdatePlan {
  productId: string;
  updatedVariants: GarmentVariant[];
  updatedTotalStock: number;
}

export function planStockReservation(
  productsById: Map<string, Product>,
  items: Pick<OrderItem, 'productId' | 'name' | 'colorName' | 'size' | 'quantity'>[],
): StockUpdatePlan[] {
  const workingVariants = new Map<string, GarmentVariant[]>();

  for (const item of items) {
    if (item.quantity <= 0 || !Number.isInteger(item.quantity)) {
      throw new Error(`Invalid quantity for ${item.name}.`);
    }
    const product = productsById.get(item.productId);
    if (!product) {
      throw new Error(`Product "${item.name}" is no longer available.`);
    }
    const variants =
      workingVariants.get(item.productId) ??
      product.variants.map((v) => ({ ...v }));

    const variantIndex = variants.findIndex(
      (v) => v.colorName === item.colorName && v.size === item.size,
    );
    if (variantIndex === -1) {
      throw new Error(
        `Variant ${item.colorName} / ${item.size} not found for ${item.name}.`,
      );
    }
    if (variants[variantIndex].stock < item.quantity) {
      throw new Error(
        `Insufficient stock for ${item.name} (${item.colorName}, ${item.size}). Available: ${variants[variantIndex].stock}.`,
      );
    }
    variants[variantIndex] = {
      ...variants[variantIndex],
      stock: variants[variantIndex].stock - item.quantity,
    };
    workingVariants.set(item.productId, variants);
  }

  const plans: StockUpdatePlan[] = [];
  for (const [productId, updatedVariants] of workingVariants.entries()) {
    plans.push({
      productId,
      updatedVariants,
      updatedTotalStock: computeTotalStock(updatedVariants),
    });
  }
  return plans;
}

export function planStockRestoration(
  productsById: Map<string, Product>,
  items: Pick<OrderItem, 'productId' | 'colorName' | 'size' | 'quantity'>[],
): StockUpdatePlan[] {
  const workingVariants = new Map<string, GarmentVariant[]>();

  for (const item of items) {
    const product = productsById.get(item.productId);
    if (!product) continue;

    const variants =
      workingVariants.get(item.productId) ??
      product.variants.map((v) => ({ ...v }));

    const variantIndex = variants.findIndex(
      (v) => v.colorName === item.colorName && v.size === item.size,
    );
    if (variantIndex !== -1) {
      variants[variantIndex] = {
        ...variants[variantIndex],
        stock: variants[variantIndex].stock + Math.max(0, item.quantity),
      };
      workingVariants.set(item.productId, variants);
    }
  }

  const plans: StockUpdatePlan[] = [];
  for (const [productId, updatedVariants] of workingVariants.entries()) {
    plans.push({
      productId,
      updatedVariants,
      updatedTotalStock: computeTotalStock(updatedVariants),
    });
  }
  return plans;
}

export function computeOrderCogs(
  items: Pick<OrderItem, 'productId' | 'quantity'>[],
  internalsByProductId: Map<string, ProductInternal>,
): number {
  return items.reduce((sum, item) => {
    const internal = internalsByProductId.get(item.productId);
    const unitCost = internal ? Math.max(0, internal.costEgp) : 0;
    return sum + unitCost * item.quantity;
  }, 0);
}

export interface OrderTransitionResult {
  nextOrder: Order;
  reserveStock: boolean;
  restoreStock: boolean;
  newLedgerEntry: LedgerEntry | null;
}

export function computeOrderTransition(
  order: Order,
  nextStatus: OrderStatus,
  nextPaymentStatus: PaymentStatus,
  internalsByProductId: Map<string, ProductInternal>,
  nowIso: string = new Date().toISOString(),
): OrderTransitionResult {
  const isCancellingOrRefunding =
    nextStatus === 'cancelled' || nextStatus === 'refunded';
  const wasCancellingOrRefunding =
    order.orderStatus === 'cancelled' || order.orderStatus === 'refunded';
  const isConfirmingOrPaid =
    nextStatus === 'confirmed' ||
    nextStatus === 'preparing' ||
    nextStatus === 'shipped' ||
    nextStatus === 'delivered' ||
    nextPaymentStatus === 'paid';

  let reserveStock = false;
  let restoreStock = false;
  let nextStockReserved = order.stockReserved;
  let nextLedgerSynced = order.ledgerSynced;
  let newLedgerEntry: LedgerEntry | null = null;

  if (!isCancellingOrRefunding && isConfirmingOrPaid && !order.stockReserved) {
    reserveStock = true;
    nextStockReserved = true;
  }

  if (isCancellingOrRefunding && order.stockReserved) {
    restoreStock = true;
    nextStockReserved = false;
  }

  // Prevent double-counting: emit sale revenue exactly once when transitioning into confirmed/paid
  if (
    !isCancellingOrRefunding &&
    isConfirmingOrPaid &&
    !order.ledgerSynced
  ) {
    const cogsEgp = computeOrderCogs(order.items, internalsByProductId);
    newLedgerEntry = {
      id: `ledger_sale_${order.id}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      channel: order.channel,
      entryType: order.channel === 'pos' ? 'pos_sale' : 'sale_revenue',
      grossEgp: order.subtotalEgp,
      discountEgp: order.discountEgp,
      netEgp: order.totalEgp - order.shippingEgp,
      cogsEgp,
      paymentMethod: order.paymentMethod,
      createdAt: nowIso,
    };
    nextLedgerSynced = true;
  }

  // If previously synced to ledger and now cancelled/refunded, record reversal once
  if (
    isCancellingOrRefunding &&
    !wasCancellingOrRefunding &&
    order.ledgerSynced
  ) {
    const cogsEgp = computeOrderCogs(order.items, internalsByProductId);
    newLedgerEntry = {
      id: `ledger_rev_${order.id}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      channel: order.channel,
      entryType: 'refund_reversal',
      grossEgp: -order.subtotalEgp,
      discountEgp: -order.discountEgp,
      netEgp: -(order.totalEgp - order.shippingEgp),
      cogsEgp: -cogsEgp,
      paymentMethod: order.paymentMethod,
      createdAt: nowIso,
    };
  }

  return {
    nextOrder: {
      ...order,
      orderStatus: nextStatus,
      paymentStatus:
        nextStatus === 'refunded'
          ? 'refunded'
          : nextStatus === 'delivered' && order.paymentStatus === 'pending'
            ? 'paid'
            : nextPaymentStatus,
      stockReserved: nextStockReserved,
      ledgerSynced: nextLedgerSynced,
      updatedAt: nowIso,
    },
    reserveStock,
    restoreStock,
    newLedgerEntry,
  };
}

export interface AccountingSummary {
  netRevenueEgp: number;
  websiteRevenueEgp: number;
  posRevenueEgp: number;
  totalCogsEgp: number;
  grossMarginEgp: number;
  totalDiscountsEgp: number;
  refundsCount: number;
}

export function summarizeAccounting(entries: LedgerEntry[]): AccountingSummary {
  let netRevenueEgp = 0;
  let websiteRevenueEgp = 0;
  let posRevenueEgp = 0;
  let totalCogsEgp = 0;
  let totalDiscountsEgp = 0;
  let refundsCount = 0;

  for (const e of entries) {
    netRevenueEgp += e.netEgp;
    totalCogsEgp += e.cogsEgp;
    totalDiscountsEgp += e.discountEgp;
    if (e.channel === 'website') {
      websiteRevenueEgp += e.netEgp;
    } else {
      posRevenueEgp += e.netEgp;
    }
    if (e.entryType === 'refund_reversal') {
      refundsCount += 1;
    }
  }

  return {
    netRevenueEgp,
    websiteRevenueEgp,
    posRevenueEgp,
    totalCogsEgp,
    grossMarginEgp: netRevenueEgp - totalCogsEgp,
    totalDiscountsEgp,
    refundsCount,
  };
}

export interface CheckoutValidationErrors {
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  governorate?: string;
}

export function validateCheckoutForm(input: {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  governorate: string;
}): CheckoutValidationErrors {
  const errors: CheckoutValidationErrors = {};
  if (input.customerName.trim().length < 2) {
    errors.customerName = 'Please enter your full name.';
  }
  const normalizedPhone = input.customerPhone.replace(/[\s\-()]/g, '');
  if (!/^(\+?20|0)?1[0125]\d{8}$/.test(normalizedPhone) && normalizedPhone.length < 8) {
    errors.customerPhone = 'Enter a valid mobile number (e.g. 01012345678).';
  }
  if (input.deliveryAddress.trim().length < 6) {
    errors.deliveryAddress = 'Please enter street, building, and apartment details.';
  }
  if (input.governorate.trim().length < 2) {
    errors.governorate = 'Please select a governorate.';
  }
  return errors;
}

export function generateOrderNumber(now: Date = new Date()): string {
  const year = now.getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `SF-${year}-${suffix}`;
}
