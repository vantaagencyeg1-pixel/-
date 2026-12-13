import { useMemo, useState } from 'react';
import { formatEgp } from '../../lib/commerce';
import { updateAdminOrderStatus } from '../../lib/storeService';
import type { Order, OrderStatus, PaymentStatus, ProductInternal } from '../../types/store';

export interface OrdersManagerProps {
  orders: Order[];
  internalsByProductId: Map<string, ProductInternal>;
}

const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
];

export function OrdersManager({ orders, internalsByProductId }: OrdersManagerProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [updating, setUpdating] = useState(false);
  const [feedback, setFeedback] = useState('');

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return orders;
    return orders.filter((o) => o.orderStatus === statusFilter);
  }, [orders, statusFilter]);

  const handleUpdate = async (
    order: Order,
    nextStatus: OrderStatus,
    nextPayment: PaymentStatus,
  ) => {
    setUpdating(true);
    setFeedback('');
    try {
      await updateAdminOrderStatus(order, nextStatus, nextPayment, internalsByProductId);
      setFeedback(`Updated ${order.orderNumber} to ${nextStatus}. Inventory & accounting ledger synced.`);
      setSelectedOrder(null);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Order update failed.');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#E2DFD8] bg-white p-4">
        <div>
          <h2 className="text-base font-semibold text-[#1A1917]">
            Website & POS Orders
          </h2>
          <p className="text-xs text-[#736D65]">
            Confirming records revenue once without double-counting. Cancelling or refunding restores variant stock automatically.
          </p>
        </div>

        <select
          aria-label="Filter orders by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | OrderStatus)}
          className="h-9 border border-[#D4CBB9] bg-[#FAF8F4] px-3 text-xs"
        >
          <option value="all">All Statuses ({orders.length})</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {feedback && (
        <div className="border border-[#B8CBB2] bg-[#F2F7F0] px-4 py-2.5 text-xs text-[#3D5236]">
          {feedback}
        </div>
      )}

      <div className="overflow-x-auto border border-[#E2DFD8] bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2DFD8] bg-[#FAF8F4] text-[#736D65]">
              <th className="px-4 py-3 font-medium">Order ID</th>
              <th className="px-4 py-3 font-medium">Channel</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Items</th>
              <th className="px-4 py-3 text-right font-medium">Total</th>
              <th className="px-4 py-3 font-medium">Payment</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0ECE3]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-[#736D65]">
                  No orders in this status view yet.
                </td>
              </tr>
            ) : (
              filtered.map((o) => (
                <tr key={o.id} className="hover:bg-[#FAF8F4]">
                  <td className="px-4 py-3 font-mono-tabular font-medium text-[#1A1917]">
                    {o.orderNumber}
                  </td>
                  <td className="px-4 py-3 uppercase tracking-wider text-[11px] text-[#736D65]">
                    {o.channel}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#1A1917]">{o.customerName}</p>
                    <p className="font-mono-tabular text-[11px] text-[#736D65]">
                      {o.customerPhone}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-[#524C44]">
                    {o.items.reduce((s, i) => s + i.quantity, 0)} pcs
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular font-medium text-[#1A1917]">
                    {formatEgp(o.totalEgp)}
                  </td>
                  <td className="px-4 py-3 text-[#524C44]">
                    {o.paymentMethod} · {o.paymentStatus}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#1A1917]">
                    {o.orderStatus}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(o)}
                      className="border border-[#D4CBB9] px-3 py-1 text-xs font-medium text-[#1A1917] hover:bg-[#EFEAE0]"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl border border-[#D4CBB9] bg-[#FAF8F4] p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#DDD5C7] pb-3">
              <div>
                <p className="font-mono-tabular text-xs text-[#736D65]">
                  {selectedOrder.orderNumber} · {selectedOrder.channel.toUpperCase()}
                </p>
                <h3 className="font-display mt-1 text-2xl text-[#1A1917]">
                  {selectedOrder.customerName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="border border-[#D4CBB9] px-3 py-1 text-xs"
              >
                Close
              </button>
            </div>

            <div className="mt-4 space-y-2 text-xs text-[#524C44]">
              <p>
                <strong>Phone:</strong> {selectedOrder.customerPhone}
              </p>
              <p>
                <strong>Address:</strong> {selectedOrder.deliveryAddress}
                {selectedOrder.governorate ? `, ${selectedOrder.governorate}` : ''}
              </p>
              <p>
                <strong>Stock Reserved:</strong> {selectedOrder.stockReserved ? 'Yes' : 'No'} ·{' '}
                <strong>Ledger Recorded:</strong> {selectedOrder.ledgerSynced ? 'Yes' : 'No'}
              </p>
            </div>

            <ul className="mt-4 divide-y divide-[#E5DEC9] border-y border-[#E5DEC9] text-xs">
              {selectedOrder.items.map((item, idx) => (
                <li key={idx} className="flex justify-between py-2.5">
                  <span>
                    {item.name} ({item.colorName} / {item.size}) × {item.quantity}
                  </span>
                  <span className="font-mono-tabular font-medium">
                    {formatEgp(item.unitPriceEgp * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-5 flex flex-wrap gap-2">
              {selectedOrder.orderStatus === 'pending' && (
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => handleUpdate(selectedOrder, 'confirmed', selectedOrder.paymentStatus)}
                  className="bg-[#1A1917] px-4 py-2 text-xs font-medium text-white"
                >
                  Confirm Order & Record Revenue
                </button>
              )}
              {['confirmed', 'preparing', 'shipped'].includes(selectedOrder.orderStatus) && (
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => handleUpdate(selectedOrder, 'delivered', 'paid')}
                  className="bg-[#3D5236] px-4 py-2 text-xs font-medium text-white"
                >
                  Mark Delivered & Paid
                </button>
              )}
              {!['cancelled', 'refunded'].includes(selectedOrder.orderStatus) && (
                <button
                  type="button"
                  disabled={updating}
                  onClick={() =>
                    handleUpdate(
                      selectedOrder,
                      selectedOrder.ledgerSynced ? 'refunded' : 'cancelled',
                      selectedOrder.ledgerSynced ? 'refunded' : selectedOrder.paymentStatus,
                    )
                  }
                  className="border border-[#9B2C2C] px-4 py-2 text-xs font-medium text-[#9B2C2C] hover:bg-[#FDF2F2]"
                >
                  Cancel / Refund & Restore Stock
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
