import React, { useState } from 'react';
import {
  AlertCircle,
  Clock,
  CreditCard,
  FileText,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  ShoppingBag,
  User,
} from 'lucide-react';
import { formatTZS } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import { Order, OrderStatus } from '../../types';

const formatOrderTimestamp = (iso?: string): string => {
  if (!iso) return 'Just now';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getStatusStyle = (status: Order['orderStatus']): string => {
  switch (status) {
    case 'PENDING':
      return 'bg-[#FBECEF] text-[#38251F] border border-[#E8B8BC]';
    case 'ACCEPTED':
    case 'PREPARING':
      return 'bg-[#FFF5E5] text-[#7A4B00] border border-[#E6C78F]';
    case 'READY':
      return 'bg-[#E8F4FD] text-[#0C4A6E] border border-[#BAE6FD]';
    case 'COMPLETED':
      return 'bg-[#E6F4EC] text-[#175B38] border border-[#1E7E4E]/30';
    case 'REJECTED':
    case 'CANCELLED':
    default:
      return 'bg-light-error-container text-light-on-error-container border border-light-error/25';
  }
};

export const StaffOrdersTab: React.FC = () => {
  const {
    orders,
    ordersError,
    refreshStaffOrdersFromServer,
    updateOrderStatus,
    markCodCollected,
  } = useStore();
  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [rejectTarget, setRejectTarget] = useState<Order | null>(null);
  const [rejectReason, setRejectReason] = useState('Kitchen at full capacity');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [refreshingOrders, setRefreshingOrders] = useState(false);

  const handleStatusChange = async (
    orderId: string,
    nextStatus: OrderStatus,
    reason?: string
  ) => {
    setUpdatingOrderId(orderId);
    try {
      await updateOrderStatus(orderId, nextStatus, reason);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleMarkCod = async (orderId: string) => {
    setUpdatingOrderId(orderId);
    try {
      await markCodCollected(orderId);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleRefreshOrders = async () => {
    setRefreshingOrders(true);
    try {
      await refreshStaffOrdersFromServer();
    } finally {
      setRefreshingOrders(false);
    }
  };

  const incoming = orders.filter((o) => o.orderStatus === 'PENDING');
  const activeKitchen = orders.filter((o) =>
    ['ACCEPTED', 'PREPARING', 'READY'].includes(o.orderStatus)
  );
  const history = orders.filter((o) =>
    ['COMPLETED', 'REJECTED', 'CANCELLED'].includes(o.orderStatus)
  );

  const renderOrderCard = (order: Order, highlighted = false) => {
    const isOrderBusy = updatingOrderId === order.id;
    const customerName = order.customerDetails?.fullName || 'Customer';
    const customerPhone = order.customerDetails?.phone?.trim() || '';
    const customerEmail = order.customerDetails?.email?.trim() || '';
    const landmark = order.customerDetails?.locationInstructions?.trim() || '';
    const isPickup = order.deliveryAddress?.toLowerCase().startsWith('pickup at ');
    const showCodButton =
      order.paymentMethod === 'CASH_ON_DELIVERY' &&
      order.paymentStatus !== 'PAID' &&
      order.orderStatus !== 'REJECTED' &&
      order.orderStatus !== 'CANCELLED';
    const hasActions =
      order.orderStatus === 'PENDING' ||
      order.orderStatus === 'ACCEPTED' ||
      order.orderStatus === 'PREPARING' ||
      order.orderStatus === 'READY' ||
      showCodButton;

    return (
      <article
        key={order.id}
        className={`bg-light-surface-container-lowest rounded-xl p-4 sm:p-5 flex flex-col gap-4 ${
          highlighted ? 'border-2 border-[#E8B8BC] shadow-sm' : 'border border-light-outline-variant'
        }`}
      >
        {/* Order Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-light-outline-variant pb-3.5">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-mono-md font-semibold text-[#38251F]">
                {order.orderNumber}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded font-label text-label-sm ${getStatusStyle(
                  order.orderStatus
                )}`}
              >
                {order.orderStatus}
              </span>
              <span className="font-label text-label-sm text-[#5E4E4A]">
                {isPickup ? 'Pickup' : 'Delivery'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-light-on-surface-variant">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>Placed {formatOrderTimestamp(order.createdAt)}</span>
              </span>
              {order.estimatedReadyTime && (
                <span>· Est. Ready {order.estimatedReadyTime}</span>
              )}
            </div>
          </div>

          <div className="text-left sm:text-right min-w-0">
            <span className="font-mono text-title-lg text-[#38251F] font-bold tabular-nums block">
              {formatTZS(order.total)}
            </span>
            <span className="inline-flex items-center sm:justify-end gap-1 font-label text-label-sm text-[#5E4E4A] break-words">
              <CreditCard className="w-3.5 h-3.5 shrink-0" />
              <span>
                {order.paymentMethod.replace(/_/g, ' ')} ·{' '}
                {order.paymentStatus.replace(/_/g, ' ')}
              </span>
            </span>
          </div>
        </div>

        {/* Customer Details & Order Details */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Customer Details */}
          <div className="lg:col-span-5 rounded-lg bg-[#FFF8F5] border border-light-outline-variant p-4 flex flex-col gap-2.5">
            <span className="font-label text-label-sm uppercase tracking-wider text-[#5E4E4A]">
              Customer Details
            </span>

            <div className="flex items-start gap-2.5">
              <User className="w-4 h-4 text-[#38251F] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="font-title text-title-sm text-[#171414] block">
                  {customerName}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Phone className="w-4 h-4 text-[#38251F] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="font-label text-label-sm text-[#5E4E4A] block">
                  Phone Number
                </span>
                {customerPhone ? (
                  <a
                    href={`tel:${customerPhone.replace(/\s+/g, '')}`}
                    className="font-mono text-body-md font-semibold text-[#38251F] hover:underline tabular-nums break-all"
                  >
                    {customerPhone}
                  </a>
                ) : (
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Not provided
                  </span>
                )}
              </div>
            </div>

            {customerEmail && (
              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#38251F] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <span className="font-label text-label-sm text-[#5E4E4A] block">Email</span>
                  <span className="font-body text-body-sm text-[#171414] break-all">
                    {customerEmail}
                  </span>
                </div>
              </div>
            )}

            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#38251F] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="font-label text-label-sm text-[#5E4E4A] block">
                  {isPickup ? 'Pickup Location' : 'Delivery Address'}
                </span>
                <span className="font-body text-body-sm text-[#171414] break-words block">
                  {order.deliveryAddress}
                </span>
                {landmark && (
                  <span className="font-body text-body-sm text-[#5E4E4A] block mt-1 break-words">
                    Landmark / Directions: {landmark}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Order Details */}
          <div className="lg:col-span-7 rounded-lg bg-light-surface-container-low border border-light-outline-variant p-4 flex flex-col justify-between gap-3">
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-1.5 font-label text-label-sm uppercase tracking-wider text-[#5E4E4A]">
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Order Details ({order.items.length} item{order.items.length === 1 ? '' : 's'})</span>
              </div>

              <ul className="divide-y divide-light-outline-variant/70 text-body-sm">
                {order.items.map((item, idx) => {
                  const lineAmount = item.lineTotal ?? item.unitPrice * item.quantity;
                  return (
                    <li key={idx} className="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-body text-[#171414]">
                          <strong className="font-semibold">{item.quantity}x</strong> {item.name}
                        </span>
                        {item.addons && item.addons.length > 0 && (
                          <span className="font-body text-body-sm text-[#5E4E4A] block">
                            Extras: {item.addons.join(', ')}
                          </span>
                        )}
                        {item.specialInstructions && (
                          <span className="font-body text-body-sm text-[#38251F] block italic">
                            Dish note: {item.specialInstructions}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-body-sm text-[#171414] tabular-nums shrink-0">
                        {formatTZS(lineAmount)}
                      </span>
                    </li>
                  );
                })}
              </ul>

              {order.notes && (
                <div className="rounded-md bg-[#FDF2EE] border border-[#E8B8BC]/60 px-3 py-2 flex items-start gap-2">
                  <FileText className="w-4 h-4 text-[#38251F] mt-0.5 shrink-0" />
                  <p className="font-body text-body-sm text-[#38251F]">
                    <strong>Kitchen Note:</strong> {order.notes}
                  </p>
                </div>
              )}

              {order.rejectionReason && (
                <div className="rounded-md bg-light-error-container px-3 py-2 font-body text-body-sm text-light-on-error-container">
                  <strong>Rejection Reason:</strong> {order.rejectionReason}
                </div>
              )}
            </div>

            <div className="border-t border-light-outline-variant pt-2.5 flex flex-wrap items-center justify-between gap-2 text-body-sm">
              <div className="flex flex-wrap items-center gap-3 text-[#5E4E4A]">
                <span className="tabular-nums">Subtotal: {formatTZS(order.subtotal)}</span>
                <span>·</span>
                <span className="tabular-nums">Delivery: {formatTZS(order.deliveryFee)}</span>
              </div>
              <span className="font-mono font-semibold text-[#38251F] tabular-nums">
                Total: {formatTZS(order.total)}
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        {hasActions && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {order.orderStatus === 'PENDING' && (
              <>
                <button
                  type="button"
                  disabled={isOrderBusy}
                  onClick={() => void handleStatusChange(order.id, 'ACCEPTED')}
                  className="flex-1 sm:flex-none px-5 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414] disabled:opacity-50"
                >
                  {isOrderBusy ? 'Updating...' : 'Accept Order'}
                </button>
                <button
                  type="button"
                  disabled={isOrderBusy}
                  onClick={() => {
                    setRejectTarget(order);
                    setRejectReason('Kitchen at full capacity');
                  }}
                  className="px-4 py-2.5 rounded-lg bg-light-error-container text-light-on-error-container font-label text-label-md disabled:opacity-50"
                >
                  Reject
                </button>
              </>
            )}

            {order.orderStatus === 'ACCEPTED' && (
              <button
                type="button"
                disabled={isOrderBusy}
                onClick={() => void handleStatusChange(order.id, 'PREPARING')}
                className="px-4 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414] disabled:opacity-50"
              >
                {isOrderBusy ? 'Updating...' : 'Start Preparing'}
              </button>
            )}
            {order.orderStatus === 'PREPARING' && (
              <button
                type="button"
                disabled={isOrderBusy}
                onClick={() => void handleStatusChange(order.id, 'READY')}
                className="px-4 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414] disabled:opacity-50"
              >
                {isOrderBusy ? 'Updating...' : 'Mark Ready'}
              </button>
            )}
            {order.orderStatus === 'READY' && (
              <button
                type="button"
                disabled={isOrderBusy}
                onClick={() => void handleStatusChange(order.id, 'COMPLETED')}
                className="px-4 py-2 rounded-lg bg-[#1E7E4E] text-white font-label text-label-md disabled:opacity-50"
              >
                {isOrderBusy ? 'Updating...' : 'Mark Completed'}
              </button>
            )}
            {showCodButton && (
              <button
                type="button"
                disabled={isOrderBusy}
                onClick={() => void handleMarkCod(order.id)}
                className="px-3.5 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container disabled:opacity-50"
              >
                {isOrderBusy ? 'Updating...' : 'Mark Cash Collected'}
              </button>
            )}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="flex flex-col gap-8">
      {ordersError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-light-error-container text-light-on-error-container font-body text-body-sm flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{ordersError}</span>
          </div>
          <button
            type="button"
            disabled={refreshingOrders}
            onClick={() => void handleRefreshOrders()}
            className="px-3 py-1.5 rounded-lg bg-white border border-light-outline-variant text-[#171414] font-label text-label-sm"
          >
            Retry
          </button>
        </div>
      )}

      {/* Incoming Orders */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-headline text-headline-sm text-[#171414]">
            Incoming Orders Awaiting Acceptance ({incoming.length})
          </h2>
          <button
            type="button"
            disabled={refreshingOrders}
            onClick={() => void handleRefreshOrders()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm hover:bg-light-surface-container-low disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshingOrders ? 'animate-spin' : ''}`} />
            <span>{refreshingOrders ? 'Refreshing...' : 'Refresh Orders'}</span>
          </button>
        </div>

        {incoming.length === 0 ? (
          <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 text-light-on-surface-variant font-body text-body-md">
            No pending orders right now. New customer orders appear automatically in real time.
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {incoming.map((order) => renderOrderCard(order, true))}
          </div>
        )}
      </section>

      {/* Active Kitchen vs History */}
      <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 sm:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 border-b border-light-outline-variant pb-3">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`px-4 py-2 rounded-lg font-label text-label-md ${
              tab === 'active'
                ? 'bg-[#38251F] text-[#FFF8F5]'
                : 'bg-light-surface-container-low text-light-on-surface-variant'
            }`}
          >
            In Kitchen ({activeKitchen.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-4 py-2 rounded-lg font-label text-label-md ${
              tab === 'history'
                ? 'bg-[#38251F] text-[#FFF8F5]'
                : 'bg-light-surface-container-low text-light-on-surface-variant'
            }`}
          >
            Order History ({history.length})
          </button>
        </div>

        {(tab === 'active' ? activeKitchen : history).length === 0 ? (
          <p className="font-body text-body-md text-light-on-surface-variant py-4">
            No orders in this list yet.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {(tab === 'active' ? activeKitchen : history).map((order) =>
              renderOrderCard(order, false)
            )}
          </div>
        )}
      </section>

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-[#171414]/60 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-5 sm:p-6 max-w-md w-full flex flex-col gap-4 max-h-[90dvh] overflow-y-auto">
            <h2 className="font-headline text-headline-sm">
              Reject Order {rejectTarget.orderNumber}?
            </h2>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Reason sent to customer</span>
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-body text-body-md"
              />
            </label>
            <div className="flex flex-wrap gap-2 justify-end">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-lg border border-light-outline-variant font-label text-label-md"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={updatingOrderId === rejectTarget.id}
                onClick={() => {
                  const target = rejectTarget;
                  setRejectTarget(null);
                  void handleStatusChange(target.id, 'REJECTED', rejectReason);
                }}
                className="px-4 py-2 rounded-lg bg-light-error text-white font-label text-label-md disabled:opacity-50"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
