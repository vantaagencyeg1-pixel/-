# STORE FLOW Firestore Security Specification

## 1. Data Invariants
1. **Unpublished Catalog & Internal Cost Isolation**: Unauthenticated or non-admin storefront visitors can only read `products` where `published == true`. Internal purchase costs (`costEgp`), supplier names, and margin notes live exclusively in `product_internals`, readable/writable only by verified admins.
2. **Atomic Checkout Reservation (Anti-Overselling & Anti-Tampering)**: Public checkout requests may only create an `orders/{orderId}` document with `channel == 'website'`, `orderStatus == 'pending'`, `paymentStatus == 'pending'`, `ledgerSynced == false`, and may only decrement `products/{productId}` stock (`variants`, `totalStock`, `lastOrderId`, `updatedAt`) atomically in the same batch verified via `existsAfter(/databases/$(database)/documents/orders/$(incoming().lastOrderId))`.
3. **PII Isolation**: Customer names, phone numbers, delivery addresses, and financial ledger entries (`orders`, `customers`, `accounting_ledger`) are readable and listable strictly by verified admins (`isAdmin()`).
4. **Path Variable & Payload Boundaries**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), all strings enforce explicit `.size()` ceilings, and `request.resource.data.keys().hasOnly(...)` blocks shadow fields.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Yield PERMISSION_DENIED)
1. **Unpublished Product Read**: Public `get` on `/products/draft-coat` where `published: false`.
2. **Internal Cost Leakage**: Public `get` or `list` on `/product_internals/atelier-coat`.
3. **Price Tampering via Checkout Batch**: Public `update` on `/products/atelier-coat` modifying `priceEgp` alongside `variants`.
4. **Orphan Stock Mutation**: Public `update` on `/products/atelier-coat` decreasing `totalStock` without a matching `orders/{lastOrderId}` document created in the same batch (`existsAfter` fails).
5. **Stock Inflation**: Public `update` on `/products/atelier-coat` with `totalStock > existing().totalStock`.
6. **Shadow Field Injection on Order**: Public `create` on `/orders/ord_1` adding `isAdminOverride: true`.
7. **Self-Confirmed Website Order**: Public `create` on `/orders/ord_2` setting `orderStatus: 'delivered'` or `paymentStatus: 'paid'` or `ledgerSynced: true`.
8. **Customer PII Enumeration**: Public `list` on `/orders` or `/customers`.
9. **Accounting Ledger Tampering**: Non-admin `create` or `update` on `/accounting_ledger/entry_1`.
10. **Unverified Admin Email Spoof**: Request with `email == 'vanta.agency.eg1@gmail.com'` and `email_verified == false`.
11. **Oversized ID Poisoning**: Document creation with 500-character document ID containing invalid characters (`../admin`).
12. **Self-Promotion to Admin**: Authenticated non-admin writing `/admins/{uid}`.
