export type GarmentCategory =
  | 'Shirts'
  | 'T-Shirts'
  | 'Pants'
  | 'Jackets'
  | 'Accessories';

export type GarmentType =
  | 'jacket'
  | 'shirt'
  | 'tshirt'
  | 'trousers'
  | 'accessory';

export type WardrobeRail =
  | 'outerwear'
  | 'essentials'
  | 'tailoring'
  | 'plinth';

export interface GarmentColor {
  name: string;
  hex: string;
}

export interface GarmentVariant {
  sku: string;
  colorName: string;
  colorHex: string;
  size: string;
  stock: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  slug?: string;
  category: GarmentCategory;
  collectionId?: string;
  description?: string;
  fabric?: string;
  priceEgp: number;
  compareAtEgp?: number;
  published: boolean;
  featured: boolean;
  isNewArrival: boolean;
  sortOrder: number;
  imageUrl?: string;
  galleryUrls?: string[];
  modelUrl?: string;
  garmentType: GarmentType;
  wardrobeRail: WardrobeRail;
  colors?: GarmentColor[];
  sizes?: string[];
  variants: GarmentVariant[];
  totalStock: number;
  lastOrderId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductInternal {
  productId: string;
  costEgp: number;
  supplier?: string;
  notes?: string;
  updatedAt: string;
}

export interface Collection {
  id: string;
  name: string;
  season: string;
  description?: string;
  sortOrder: number;
  active: boolean;
  updatedAt: string;
}

export interface Banner {
  id: string;
  placement: 'hero' | 'editorial' | 'announcement';
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  imageUrl?: string;
  active: boolean;
  updatedAt: string;
}

export type OrderChannel = 'website' | 'pos';

export type PaymentMethod =
  | 'cod'
  | 'card_on_delivery'
  | 'instapay'
  | 'pos_cash'
  | 'pos_card';

export type PaymentStatus = 'pending' | 'paid' | 'refunded';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  colorName: string;
  colorHex: string;
  size: string;
  quantity: number;
  unitPriceEgp: number;
  imageUrl?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  channel: OrderChannel;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  governorate?: string;
  notes?: string;
  items: OrderItem[];
  subtotalEgp: number;
  discountEgp: number;
  shippingEgp: number;
  totalEgp: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  stockReserved: boolean;
  ledgerSynced: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LedgerEntry {
  id: string;
  orderId: string;
  orderNumber: string;
  channel: OrderChannel;
  entryType: 'sale_revenue' | 'refund_reversal' | 'pos_sale';
  grossEgp: number;
  discountEgp: number;
  netEgp: number;
  cogsEgp: number;
  paymentMethod: string;
  createdAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address?: string;
  ordersCount: number;
  totalSpendEgp: number;
  lastOrderAt: string;
}

export interface StoreSettings {
  id: string;
  reservationPolicy: 'reserve_on_checkout' | 'reserve_on_confirm';
  freeShippingThresholdEgp: number;
  shippingFeeEgp: number;
  whatsappNumber?: string;
  storeAddress?: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  category: GarmentCategory;
  colorName: string;
  colorHex: string;
  size: string;
  quantity: number;
  unitPriceEgp: number;
  maxStock: number;
  imageUrl?: string;
}
