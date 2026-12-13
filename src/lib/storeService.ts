import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  computeOrderCogs,
  computeOrderTransition,
  computeTotalStock,
  generateOrderNumber,
  planStockReservation,
  planStockRestoration,
} from './commerce';
import {
  SEED_BANNERS,
  SEED_COLLECTIONS,
  SEED_PRODUCT_INTERNALS,
  SEED_PRODUCTS,
  SEED_SETTINGS,
} from '../data/seedCatalog';
import type {
  Banner,
  Collection,
  Customer,
  LedgerEntry,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  ProductInternal,
  StoreSettings,
} from '../types/store';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function subscribePublicProducts(
  onData: (products: Product[], fromCloud: boolean) => void,
  onError?: (err: Error) => void,
): () => void {
  const path = 'products';
  const q = query(
    collection(db, path),
    where('published', '==', true),
    limit(60),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onData(
          SEED_PRODUCTS.filter((p) => p.published).sort((a, b) => a.sortOrder - b.sortOrder),
          false,
        );
        return;
      }
      const items = snapshot.docs
        .map((d) => d.data() as Product)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      onData(items, true);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export function subscribePublicCollections(
  onData: (collections: Collection[]) => void,
): () => void {
  const path = 'collections';
  const q = query(
    collection(db, path),
    where('active', '==', true),
    limit(20),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onData(SEED_COLLECTIONS);
        return;
      }
      onData(
        snapshot.docs
          .map((d) => d.data() as Collection)
          .sort((a, b) => a.sortOrder - b.sortOrder),
      );
    },
    () => {
      onData(SEED_COLLECTIONS);
    },
  );
}

export function subscribePublicBanners(
  onData: (banners: Banner[]) => void,
): () => void {
  const path = 'banners';
  const q = query(
    collection(db, path),
    where('active', '==', true),
    limit(10),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onData(SEED_BANNERS);
        return;
      }
      onData(snapshot.docs.map((d) => d.data() as Banner));
    },
    () => {
      onData(SEED_BANNERS);
    },
  );
}

export function subscribePublicSettings(
  onData: (settings: StoreSettings) => void,
): () => void {
  const ref = doc(db, 'store_settings', 'public');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(SEED_SETTINGS);
        return;
      }
      onData(snap.data() as StoreSettings);
    },
    () => {
      onData(SEED_SETTINGS);
    },
  );
}

export interface SubmitWebsiteOrderInput {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  governorate: string;
  notes?: string;
  items: OrderItem[];
  subtotalEgp: number;
  discountEgp: number;
  shippingEgp: number;
  totalEgp: number;
  paymentMethod: Extract<PaymentMethod, 'cod' | 'card_on_delivery' | 'instapay'>;
  reservationPolicy: StoreSettings['reservationPolicy'];
}

export async function submitWebsiteOrder(
  input: SubmitWebsiteOrderInput,
): Promise<Order> {
  const nowIso = new Date().toISOString();
  const orderId = makeSafeId('ord');
  const orderNumber = generateOrderNumber();

  const orderDoc: Order = {
    id: orderId,
    orderNumber,
    channel: 'website',
    customerName: input.customerName.trim(),
    customerPhone: input.customerPhone.trim(),
    deliveryAddress: input.deliveryAddress.trim(),
    governorate: input.governorate.trim(),
    notes: input.notes?.trim() ?? '',
    items: input.items,
    subtotalEgp: input.subtotalEgp,
    discountEgp: input.discountEgp,
    shippingEgp: input.shippingEgp,
    totalEgp: input.totalEgp,
    paymentMethod: input.paymentMethod,
    paymentStatus: 'pending',
    orderStatus: 'pending',
    stockReserved: false,
    ledgerSynced: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  try {
    await runTransaction(db, async (tx) => {
      const productIds = Array.from(new Set(input.items.map((i) => i.productId)));
      const productSnaps = await Promise.all(
        productIds.map((pid) => tx.get(doc(db, 'products', pid))),
      );

      const allCloudExist = productSnaps.every((s) => s.exists());

      if (allCloudExist) {
        const productsMap = new Map<string, Product>();
        for (const s of productSnaps) {
          productsMap.set(s.id, s.data() as Product);
        }
        const plans = planStockReservation(productsMap, input.items);

        if (input.reservationPolicy === 'reserve_on_checkout') {
          orderDoc.stockReserved = true;
          tx.set(doc(db, 'orders', orderId), orderDoc);
          for (const plan of plans) {
            tx.update(doc(db, 'products', plan.productId), {
              variants: plan.updatedVariants,
              totalStock: plan.updatedTotalStock,
              lastOrderId: orderId,
              updatedAt: nowIso,
            });
          }
          return;
        }
      }

      tx.set(doc(db, 'orders', orderId), orderDoc);
    });
    return orderDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }
}

// ---------------- ADMIN & POS REAL-TIME OPERATIONS ----------------

export async function seedCloudDatabaseIfEmpty(): Promise<number> {
  const nowIso = new Date().toISOString();
  const existing = await getDocs(query(collection(db, 'products'), limit(1)));
  if (!existing.empty) return 0;

  const batch = writeBatch(db);
  for (const p of SEED_PRODUCTS) {
    batch.set(doc(db, 'products', p.id), { ...p, updatedAt: nowIso });
  }
  for (const internal of SEED_PRODUCT_INTERNALS) {
    batch.set(doc(db, 'product_internals', internal.productId), {
      ...internal,
      updatedAt: nowIso,
    });
  }
  for (const col of SEED_COLLECTIONS) {
    batch.set(doc(db, 'collections', col.id), { ...col, updatedAt: nowIso });
  }
  for (const b of SEED_BANNERS) {
    batch.set(doc(db, 'banners', b.id), { ...b, updatedAt: nowIso });
  }
  batch.set(doc(db, 'store_settings', 'public'), {
    ...SEED_SETTINGS,
    updatedAt: nowIso,
  });

  await batch.commit();
  return SEED_PRODUCTS.length;
}

export function subscribeAdminProducts(
  onData: (products: Product[]) => void,
): () => void {
  const path = 'products';
  return onSnapshot(
    query(collection(db, path), limit(100)),
    (snap) => {
      onData(
        snap.docs
          .map((d) => d.data() as Product)
          .sort((a, b) => a.sortOrder - b.sortOrder),
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function subscribeAdminProductInternals(
  onData: (internals: ProductInternal[]) => void,
): () => void {
  const path = 'product_internals';
  return onSnapshot(
    query(collection(db, path), limit(100)),
    (snap) => {
      onData(snap.docs.map((d) => d.data() as ProductInternal));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function subscribeAdminOrders(
  onData: (orders: Order[]) => void,
): () => void {
  const path = 'orders';
  return onSnapshot(
    query(collection(db, path), limit(150)),
    (snap) => {
      onData(
        snap.docs
          .map((d) => d.data() as Order)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function subscribeAdminLedger(
  onData: (entries: LedgerEntry[]) => void,
): () => void {
  const path = 'accounting_ledger';
  return onSnapshot(
    query(collection(db, path), limit(250)),
    (snap) => {
      onData(
        snap.docs
          .map((d) => d.data() as LedgerEntry)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function subscribeAdminCustomers(
  onData: (customers: Customer[]) => void,
): () => void {
  const path = 'customers';
  return onSnapshot(
    query(collection(db, path), limit(200)),
    (snap) => {
      onData(
        snap.docs
          .map((d) => d.data() as Customer)
          .sort((a, b) => b.lastOrderAt.localeCompare(a.lastOrderAt)),
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function subscribeAdminCollections(
  onData: (collections: Collection[]) => void,
): () => void {
  const path = 'collections';
  return onSnapshot(
    query(collection(db, path), limit(50)),
    (snap) => {
      onData(
        snap.docs
          .map((d) => d.data() as Collection)
          .sort((a, b) => a.sortOrder - b.sortOrder),
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function subscribeAdminBanners(
  onData: (banners: Banner[]) => void,
): () => void {
  const path = 'banners';
  return onSnapshot(
    query(collection(db, path), limit(20)),
    (snap) => {
      onData(snap.docs.map((d) => d.data() as Banner));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export async function saveProductAndInternal(
  product: Product,
  internal: ProductInternal,
): Promise<void> {
  const nowIso = new Date().toISOString();
  const normalizedProduct: Product = {
    ...product,
    totalStock: computeTotalStock(product.variants),
    updatedAt: nowIso,
    createdAt: product.createdAt || nowIso,
  };
  const normalizedInternal: ProductInternal = {
    ...internal,
    productId: product.id,
    updatedAt: nowIso,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'products', product.id), normalizedProduct);
    batch.set(doc(db, 'product_internals', product.id), normalizedInternal);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${product.id}`);
  }
}

export async function deleteAdminProduct(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
    await deleteDoc(doc(db, 'product_internals', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function saveAdminCollection(col: Collection): Promise<void> {
  const nowIso = new Date().toISOString();
  try {
    await setDoc(doc(db, 'collections', col.id), { ...col, updatedAt: nowIso });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `collections/${col.id}`);
  }
}

export async function saveAdminBanner(banner: Banner): Promise<void> {
  const nowIso = new Date().toISOString();
  try {
    await setDoc(doc(db, 'banners', banner.id), { ...banner, updatedAt: nowIso });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `banners/${banner.id}`);
  }
}

export async function saveStoreSettings(settings: StoreSettings): Promise<void> {
  const nowIso = new Date().toISOString();
  try {
    await setDoc(doc(db, 'store_settings', 'public'), {
      ...settings,
      id: 'public',
      updatedAt: nowIso,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'store_settings/public');
  }
}

export async function recordPosSale(input: {
  customerName: string;
  customerPhone: string;
  items: OrderItem[];
  discountEgp: number;
  paymentMethod: 'pos_cash' | 'pos_card' | 'instapay';
  internalsByProductId: Map<string, ProductInternal>;
}): Promise<Order> {
  const nowIso = new Date().toISOString();
  const orderId = makeSafeId('pos');
  const orderNumber = generateOrderNumber();

  const subtotalEgp = input.items.reduce(
    (sum, item) => sum + item.unitPriceEgp * item.quantity,
    0,
  );
  const discountEgp = Math.min(subtotalEgp, Math.max(0, Math.round(input.discountEgp)));
  const totalEgp = Math.max(0, subtotalEgp - discountEgp);
  const cogsEgp = computeOrderCogs(input.items, input.internalsByProductId);

  const orderDoc: Order = {
    id: orderId,
    orderNumber,
    channel: 'pos',
    customerName: input.customerName.trim() || 'Walk-in Guest',
    customerPhone: input.customerPhone.trim() || '01000000000',
    deliveryAddress: 'In-Store POS · Zamalek Atelier',
    governorate: 'Cairo',
    items: input.items,
    subtotalEgp,
    discountEgp,
    shippingEgp: 0,
    totalEgp,
    paymentMethod: input.paymentMethod,
    paymentStatus: 'paid',
    orderStatus: 'delivered',
    stockReserved: true,
    ledgerSynced: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const ledgerEntry: LedgerEntry = {
    id: `ledger_sale_${orderId}`,
    orderId,
    orderNumber,
    channel: 'pos',
    entryType: 'pos_sale',
    grossEgp: subtotalEgp,
    discountEgp,
    netEgp: totalEgp,
    cogsEgp,
    paymentMethod: input.paymentMethod,
    createdAt: nowIso,
  };

  try {
    await runTransaction(db, async (tx) => {
      const productIds = Array.from(new Set(input.items.map((i) => i.productId)));
      const snaps = await Promise.all(
        productIds.map((id) => tx.get(doc(db, 'products', id))),
      );
      const productsMap = new Map<string, Product>();
      for (const s of snaps) {
        if (!s.exists()) throw new Error(`Product ${s.id} not found.`);
        productsMap.set(s.id, s.data() as Product);
      }

      const plans = planStockReservation(productsMap, input.items);
      for (const plan of plans) {
        tx.update(doc(db, 'products', plan.productId), {
          variants: plan.updatedVariants,
          totalStock: plan.updatedTotalStock,
          lastOrderId: orderId,
          updatedAt: nowIso,
        });
      }

      tx.set(doc(db, 'orders', orderId), orderDoc);
      tx.set(doc(db, 'accounting_ledger', ledgerEntry.id), ledgerEntry);

      const cleanPhone = orderDoc.customerPhone.replace(/[^a-zA-Z0-9_-]/g, '');
      if (cleanPhone.length >= 6 && cleanPhone !== '01000000000') {
        const custRef = doc(db, 'customers', `cust_${cleanPhone}`);
        const custSnap = await tx.get(custRef);
        const existingCust = custSnap.exists() ? (custSnap.data() as Customer) : null;
        tx.set(custRef, {
          id: `cust_${cleanPhone}`,
          name: orderDoc.customerName,
          phone: orderDoc.customerPhone,
          address: existingCust?.address ?? orderDoc.deliveryAddress,
          ordersCount: (existingCust?.ordersCount ?? 0) + 1,
          totalSpendEgp: (existingCust?.totalSpendEgp ?? 0) + totalEgp,
          lastOrderAt: nowIso,
        });
      }
    });
    return orderDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }
}

export async function updateAdminOrderStatus(
  order: Order,
  nextStatus: OrderStatus,
  nextPaymentStatus: PaymentStatus,
  internalsByProductId: Map<string, ProductInternal>,
): Promise<void> {
  const nowIso = new Date().toISOString();
  const transition = computeOrderTransition(
    order,
    nextStatus,
    nextPaymentStatus,
    internalsByProductId,
    nowIso,
  );

  try {
    await runTransaction(db, async (tx) => {
      const productIds = Array.from(new Set(order.items.map((i) => i.productId)));
      const snaps = await Promise.all(
        productIds.map((id) => tx.get(doc(db, 'products', id))),
      );
      const cleanPhone = order.customerPhone.replace(/[^a-zA-Z0-9_-]/g, '');
      const shouldSyncCustomer =
        Boolean(transition.newLedgerEntry) &&
        transition.newLedgerEntry?.entryType === 'sale_revenue' &&
        cleanPhone.length >= 6;
      const custRef = doc(db, 'customers', `cust_${cleanPhone}`);
      const custSnap = shouldSyncCustomer ? await tx.get(custRef) : null;

      const productsMap = new Map<string, Product>();
      for (const s of snaps) {
        if (s.exists()) productsMap.set(s.id, s.data() as Product);
      }

      if (transition.reserveStock) {
        const plans = planStockReservation(productsMap, order.items);
        for (const plan of plans) {
          tx.update(doc(db, 'products', plan.productId), {
            variants: plan.updatedVariants,
            totalStock: plan.updatedTotalStock,
            lastOrderId: order.id,
            updatedAt: nowIso,
          });
        }
      } else if (transition.restoreStock) {
        const plans = planStockRestoration(productsMap, order.items);
        for (const plan of plans) {
          tx.update(doc(db, 'products', plan.productId), {
            variants: plan.updatedVariants,
            totalStock: plan.updatedTotalStock,
            lastOrderId: order.id,
            updatedAt: nowIso,
          });
        }
      }

      tx.set(doc(db, 'orders', order.id), transition.nextOrder);

      if (transition.newLedgerEntry) {
        tx.set(
          doc(db, 'accounting_ledger', transition.newLedgerEntry.id),
          transition.newLedgerEntry,
        );
      }

      if (shouldSyncCustomer) {
        const prev = custSnap?.exists() ? (custSnap.data() as Customer) : null;
        tx.set(custRef, {
          id: `cust_${cleanPhone}`,
          name: order.customerName,
          phone: order.customerPhone,
          address: order.deliveryAddress,
          ordersCount: (prev?.ordersCount ?? 0) + 1,
          totalSpendEgp: (prev?.totalSpendEgp ?? 0) + order.totalEgp,
          lastOrderAt: nowIso,
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function uploadAssetToServer(
  endpoint: '/api/upload/model' | '/api/upload/image',
  file: File,
): Promise<string> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Administrator sign-in required to upload files.');
  }
  const token = await user.getIdToken();
  const dataBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ fileName: file.name, dataBase64 }),
  });

  const payload = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !payload.url) {
    throw new Error(payload.error || 'Upload failed.');
  }
  return payload.url;
}
