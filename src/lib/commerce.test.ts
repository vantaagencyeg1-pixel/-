import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCartTotals,
  computeOrderTransition,
  planStockReservation,
  planStockRestoration,
  summarizeAccounting,
  validateCheckoutForm,
} from './commerce';
import type { Order, Product, ProductInternal } from '../types/store';

const sampleProduct: Product = {
  id: 'atelier-coat',
  sku: 'SF-JKT-001',
  name: 'Camel Cashmere Atelier Coat',
  category: 'Jackets',
  priceEgp: 8900,
  published: true,
  featured: true,
  isNewArrival: true,
  sortOrder: 1,
  garmentType: 'jacket',
  wardrobeRail: 'outerwear',
  variants: [
    { sku: 'SF-JKT-001-CML-M', colorName: 'Camel', colorHex: '#C29B6C', size: 'M', stock: 3 },
    { sku: 'SF-JKT-001-CML-L', colorName: 'Camel', colorHex: '#C29B6C', size: 'L', stock: 0 },
  ],
  totalStock: 3,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

test('computeCartTotals applies ATELIER10 discount and free shipping threshold accurately', () => {
  const settings = { freeShippingThresholdEgp: 4000, shippingFeeEgp: 120 };
  const totals = computeCartTotals(
    [{ unitPriceEgp: 2500, quantity: 1 }],
    settings,
    'ATELIER10',
  );
  assert.equal(totals.subtotalEgp, 2500);
  assert.equal(totals.discountEgp, 250);
  assert.equal(totals.shippingEgp, 120);
  assert.equal(totals.totalEgp, 2370);

  const freeShippingTotals = computeCartTotals(
    [{ unitPriceEgp: 5000, quantity: 1 }],
    settings,
  );
  assert.equal(freeShippingTotals.shippingEgp, 0);
  assert.equal(freeShippingTotals.totalEgp, 5000);
});

test('planStockReservation prevents overselling across simultaneous line items', () => {
  const map = new Map<string, Product>([[sampleProduct.id, sampleProduct]]);

  assert.throws(() => {
    planStockReservation(map, [
      { productId: 'atelier-coat', name: 'Camel Coat', colorName: 'Camel', size: 'M', quantity: 4 },
    ]);
  }, /Insufficient stock/);

  assert.throws(() => {
    planStockReservation(map, [
      { productId: 'atelier-coat', name: 'Camel Coat', colorName: 'Camel', size: 'L', quantity: 1 },
    ]);
  }, /Insufficient stock/);

  const plan = planStockReservation(map, [
    { productId: 'atelier-coat', name: 'Camel Coat', colorName: 'Camel', size: 'M', quantity: 2 },
  ]);
  assert.equal(plan.length, 1);
  assert.equal(plan[0].updatedVariants[0].stock, 1);
  assert.equal(plan[0].updatedTotalStock, 1);
});

test('planStockRestoration restores cancelled order stock cleanly', () => {
  const depleted: Product = {
    ...sampleProduct,
    variants: [
      { sku: 'SF-JKT-001-CML-M', colorName: 'Camel', colorHex: '#C29B6C', size: 'M', stock: 1 },
    ],
    totalStock: 1,
  };
  const map = new Map<string, Product>([[depleted.id, depleted]]);
  const restored = planStockRestoration(map, [
    { productId: 'atelier-coat', colorName: 'Camel', size: 'M', quantity: 2 },
  ]);
  assert.equal(restored[0].updatedVariants[0].stock, 3);
  assert.equal(restored[0].updatedTotalStock, 3);
});

test('computeOrderTransition records revenue once without double-counting and reverses on refund', () => {
  const internals = new Map<string, ProductInternal>([
    ['atelier-coat', { productId: 'atelier-coat', costEgp: 4200, updatedAt: '2026-01-01T00:00:00.000Z' }],
  ]);
  const baseOrder: Order = {
    id: 'ord_101',
    orderNumber: 'SF-2026-1001',
    channel: 'website',
    customerName: 'Nadia Mansour',
    customerPhone: '01012345678',
    deliveryAddress: '14 Brazil St, Zamalek',
    items: [
      {
        productId: 'atelier-coat',
        sku: 'SF-JKT-001-CML-M',
        name: 'Camel Cashmere Atelier Coat',
        colorName: 'Camel',
        colorHex: '#C29B6C',
        size: 'M',
        quantity: 1,
        unitPriceEgp: 8900,
      },
    ],
    subtotalEgp: 8900,
    discountEgp: 0,
    shippingEgp: 0,
    totalEgp: 8900,
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    orderStatus: 'pending',
    stockReserved: true,
    ledgerSynced: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  // Step 1: Confirm order -> creates 1 ledger entry
  const confirmed = computeOrderTransition(baseOrder, 'confirmed', 'pending', internals);
  assert.ok(confirmed.newLedgerEntry);
  assert.equal(confirmed.newLedgerEntry.netEgp, 8900);
  assert.equal(confirmed.newLedgerEntry.cogsEgp, 4200);
  assert.equal(confirmed.nextOrder.ledgerSynced, true);

  // Step 2: Ship and deliver -> must NOT create a duplicate ledger entry
  const shipped = computeOrderTransition(confirmed.nextOrder, 'shipped', 'paid', internals);
  assert.equal(shipped.newLedgerEntry, null);

  // Step 3: Refund -> restores stock and logs negative reversal
  const refunded = computeOrderTransition(shipped.nextOrder, 'refunded', 'refunded', internals);
  assert.equal(refunded.restoreStock, true);
  assert.ok(refunded.newLedgerEntry);
  assert.equal(refunded.newLedgerEntry.entryType, 'refund_reversal');
  assert.equal(refunded.newLedgerEntry.netEgp, -8900);

  const summary = summarizeAccounting([
    confirmed.newLedgerEntry,
    refunded.newLedgerEntry,
  ]);
  assert.equal(summary.netRevenueEgp, 0);
  assert.equal(summary.grossMarginEgp, 0);
  assert.equal(summary.refundsCount, 1);
});

test('validateCheckoutForm rejects empty or invalid customer details', () => {
  const invalid = validateCheckoutForm({
    customerName: 'A',
    customerPhone: '123',
    deliveryAddress: 'St',
    governorate: '',
  });
  assert.ok(invalid.customerName);
  assert.ok(invalid.customerPhone);
  assert.ok(invalid.deliveryAddress);
  assert.ok(invalid.governorate);

  const valid = validateCheckoutForm({
    customerName: 'Laila Hassan',
    customerPhone: '01098765432',
    deliveryAddress: '22 Hassan Sabry St, Zamalek',
    governorate: 'Cairo',
  });
  assert.deepEqual(valid, {});
});
