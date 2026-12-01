import React, { useEffect, useState } from 'react';
import { Phone } from 'lucide-react';
import { formatTZS } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';

const ORDER_STEPS = [
  { key: 'PENDING', icon: 'receipt_long' },
  { key: 'ACCEPTED', icon: 'check_circle' },
  { key: 'PREPARING', icon: 'skillet' },
  { key: 'READY', icon: 'takeout_dining' },
  { key: 'COMPLETED', icon: 'done_all' },
] as const;

export const OrderTrackingPage: React.FC<{ orderId: string }> = ({ orderId }) => {
  const {
    t,
    authReady,
    firebaseUser,
    orders,
    payments,
    kisiniaRestaurant,
    reviews,
    refreshCustomerServerOrders,
    updateOrderStatus,
    verifyPayment,
    submitReview,
    navigate,
  } = useStore();

  const order = orders.find((o) => o.id === orderId);
  const payment = payments.find((p) => p.orderId === orderId);
  const existingReview = reviews.find((r) => r.orderId === orderId);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [txRef, setTxRef] = useState(payment?.transactionReference || `SBX-${Date.now().toString().slice(-6)}`);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (order || !firebaseUser) return;
    setRefreshing(true);
    void refreshCustomerServerOrders().finally(() => {
      setRefreshing(false);
    });
  }, [order, orderId, firebaseUser, refreshCustomerServerOrders]);

  if (!order) {
    if (!authReady || refreshing) {
      return (
        <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-section text-center flex flex-col items-center gap-3">
          <p className="font-body text-body-md text-light-on-surface-variant">
            Loading order details...
          </p>
        </div>
      );
    }

    return (
      <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-section text-center flex flex-col items-center gap-4">
        <h1 className="font-headline text-headline-md">{t.tracking.notFound}</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Ensure you are signed in with the account that placed this order.
        </p>
        <button
          type="button"
          onClick={() => navigate({ view: 'account' })}
          className="px-6 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg"
        >
          {t.tracking.viewHistory}
        </button>
      </div>
    );
  }

  const stepIndexMap: Record<string, number> = {
    PENDING: 0,
    ACCEPTED: 1,
    PREPARING: 2,
    READY: 3,
    COMPLETED: 4,
  };
  const currentStep = stepIndexMap[order.orderStatus] ?? -1;

  const handleSandboxConfirm = async () => {
    if (!payment) return;
    setBusy(true);
    try {
      await verifyPayment({
        paymentId: payment.id,
        orderId: order.id,
        transactionReference: txRef,
        outcome: 'VERIFIED',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await submitReview({
        orderId: order.id,
        restaurantId: order.restaurantId,
        rating: reviewRating,
        comment: reviewComment,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-8 flex flex-col gap-8">
      {/* Header */}
      <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="font-mono text-mono-md text-[#38251F]">{order.orderNumber}</span>
          <h1 className="font-headline text-headline-lg text-[#171414]">
            {t.tracking.liveTracking}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {kisiniaRestaurant.name} · {t.tracking.estReady} {order.estimatedReadyTime || 'Soon'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`px-3.5 py-1.5 rounded-lg font-label text-label-md ${
              order.orderStatus === 'REJECTED' || order.orderStatus === 'CANCELLED'
                ? 'bg-light-error-container text-light-on-error-container'
                : order.orderStatus === 'COMPLETED'
                ? 'bg-light-success-container text-light-on-success-container'
                : 'bg-[#FBECEF] text-[#38251F]'
            }`}
          >
            {order.orderStatus}
          </span>

          {kisiniaRestaurant.phone && (
            <a
              href={`tel:${kisiniaRestaurant.phone}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-label text-label-md hover:bg-light-surface-container"
            >
              <Phone className="w-4 h-4" />
              <span>{t.tracking.callRestaurant}</span>
            </a>
          )}

          {order.orderStatus === 'PENDING' && (
            <button
              type="button"
              onClick={() => void updateOrderStatus(order.id, 'CANCELLED')}
              className="px-4 py-2 rounded-lg bg-light-error-container text-light-on-error-container font-label text-label-md"
            >
              {t.tracking.cancelOrder}
            </button>
          )}
        </div>
      </div>

      {/* Real-Time Progress Stepper */}
      {order.orderStatus === 'REJECTED' || order.orderStatus === 'CANCELLED' ? (
        <div className="p-6 rounded-xl bg-light-error-container text-light-on-error-container">
          <h2 className="font-headline text-headline-sm">
            Order {order.orderStatus === 'REJECTED' ? 'Declined by Kisinia Kitchen' : 'Cancelled'}
          </h2>
          {order.rejectionReason && (
            <p className="font-body text-body-md pt-1">Reason: {order.rejectionReason}</p>
          )}
        </div>
      ) : (
        <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-5 sm:p-8">
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
            {ORDER_STEPS.map((step, idx) => {
              const done = idx <= currentStep;
              return (
                <div key={step.key} className="flex sm:flex-col items-center gap-3 text-left sm:text-center">
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      done
                        ? 'bg-[#38251F] text-[#FFF8F5]'
                        : 'bg-light-surface-container text-light-outline'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[22px]">{step.icon}</span>
                  </div>
                  <span
                    className={`font-label text-label-md ${
                      done ? 'text-[#171414]' : 'text-light-on-surface-variant'
                    }`}
                  >
                    {t.tracking.steps[step.key]}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant text-center pt-5">
            Status updates automatically in real time as {kisiniaRestaurant.name} prepares your meal.
          </p>
        </section>
      )}

      {order.paymentStatus === 'PENDING_VERIFICATION' && payment && (
        <section className="bg-[#FDF2EE] rounded-xl border border-[#E8B8BC] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-title text-title-md text-[#171414]">
              Payment Awaiting Verification ({payment.mode} MODE)
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant break-all">
              Reference: <strong className="font-mono">{payment.transactionReference}</strong>
            </span>
          </div>
          {payment.mode === 'SANDBOX' && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                value={txRef}
                onChange={(e) => setTxRef(e.target.value)}
                className="w-full sm:w-auto min-w-0 rounded-lg border border-light-outline-variant bg-white px-3 py-2 font-mono text-mono-md"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSandboxConfirm()}
                className="w-full sm:w-auto px-4 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md whitespace-nowrap"
              >
                Verify Sandbox Payment
              </button>
            </div>
          )}
        </section>
      )}

      {/* Order Details + Customer Review */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm">Items Ordered</h2>
          <div className="divide-y divide-light-outline-variant">
            {order.items.map((item, idx) => (
              <div key={idx} className="py-3 flex justify-between gap-3">
                <div>
                  <span className="font-title text-title-sm">
                    {item.quantity}x {item.name}
                  </span>
                  {item.addons.length > 0 && (
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Extras: {item.addons.join(', ')}
                    </p>
                  )}
                </div>
                <span className="font-mono font-medium tabular-nums shrink-0">
                  {formatTZS(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="border-t border-light-outline-variant pt-3 flex flex-col gap-1.5 text-body-md">
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">Subtotal</span>
              <span className="font-mono tabular-nums">{formatTZS(order.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">Delivery Fee</span>
              <span className="font-mono tabular-nums">{formatTZS(order.deliveryFee)}</span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 font-headline text-title-lg pt-1">
              <span className="min-w-0">
                Total ({order.paymentMethod.replace(/_/g, ' ')} · {order.paymentStatus})
              </span>
              <span className="font-mono text-[#38251F] tabular-nums shrink-0">{formatTZS(order.total)}</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-6">
          <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 flex flex-col gap-2">
            <h2 className="font-headline text-headline-sm">Fulfillment Details</h2>
            <p className="font-title text-title-sm">{order.customerDetails.fullName}</p>
            <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
              {order.customerDetails.phone}
            </p>
            <p className="font-body text-body-md">{order.deliveryAddress}</p>
            {order.notes && (
              <p className="font-body text-body-sm text-[#38251F] pt-1">Notes: {order.notes}</p>
            )}
          </section>

          {order.orderStatus === 'COMPLETED' && (
            <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 flex flex-col gap-3">
              <h2 className="font-headline text-headline-sm">Rate Your Meal</h2>
              {existingReview ? (
                <div>
                  <p className="font-label text-label-md text-[#38251F]">
                    {'★'.repeat(existingReview.rating)} ({existingReview.rating}/5)
                  </p>
                  <p className="font-body text-body-md text-light-on-surface-variant pt-1">
                    {existingReview.comment}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleReviewSubmit} className="flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className={`w-9 h-9 rounded-lg border font-label text-label-md ${
                          reviewRating >= star
                            ? 'bg-[#38251F] text-[#FFF8F5] border-[#38251F]'
                            : 'bg-light-surface-container-low border-light-outline-variant'
                        }`}
                      >
                        {star}★
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share how your Kisinia meal tasted..."
                    className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 font-body text-body-md"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="self-start px-5 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md"
                  >
                    Submit Review
                  </button>
                </form>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
