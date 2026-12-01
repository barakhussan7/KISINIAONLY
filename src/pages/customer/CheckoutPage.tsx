import React, { useEffect, useState } from 'react';
import { formatTZS } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import { PaymentMethodCode } from '../../types';

const PAYMENT_OPTIONS: Array<{
  code: PaymentMethodCode;
  label: string;
  desc: string;
}> = [
  { code: 'CASH_ON_DELIVERY', label: 'Cash on Delivery / Pickup', desc: 'Pay in cash when receiving your order' },
  { code: 'M_PESA', label: 'M-Pesa (Vodacom Tanzania)', desc: 'Mobile money USSD push & transaction verification' },
  { code: 'MIXX_BY_YAS', label: 'Mixx by Yas', desc: 'Instant Yas mobile wallet payment' },
  { code: 'AIRTEL_MONEY', label: 'Airtel Money', desc: 'Airtel Tanzania mobile payment' },
  { code: 'CARD', label: 'Debit / Credit Card', desc: 'Visa or Mastercard online checkout' },
];

export const CheckoutPage: React.FC = () => {
  const {
    t,
    language,
    cart,
    kisiniaRestaurant,
    firebaseUser,
    userProfile,
    serverHealth,
    openAuthModal,
    placeOrder,
    verifyPayment,
    navigate,
    showToast,
  } = useStore();

  const defaultAddr =
    userProfile?.savedAddresses?.find((a) => a.isDefault)?.address ||
    userProfile?.savedAddresses?.[0]?.address ||
    '';

  const [fulfillmentType, setFulfillmentType] = useState<'DELIVERY' | 'PICKUP'>('DELIVERY');
  const [fullName, setFullName] = useState(
    userProfile?.fullName || firebaseUser?.displayName || ''
  );
  const [phone, setPhone] = useState(userProfile?.phone || '+255 ');
  const [deliveryAddress, setDeliveryAddress] = useState(defaultAddr);
  const [locationInstructions, setLocationInstructions] = useState('');
  const [orderNotes, setOrderNotes] = useState('');

  useEffect(() => {
    const resolvedName = userProfile?.fullName || firebaseUser?.displayName || '';
    if (resolvedName) {
      setFullName((prev) => prev || resolvedName);
    }
    if (userProfile?.phone) {
      setPhone((prev) => (!prev || prev === '+255 ' ? userProfile.phone : prev));
    }
    if (defaultAddr) {
      setDeliveryAddress((prev) => prev || defaultAddr);
    }
  }, [userProfile, firebaseUser, defaultAddr]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodCode>('CASH_ON_DELIVERY');
  const [comingSoonNotice, setComingSoonNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pendingPayment, setPendingPayment] = useState<{
    orderId: string;
    paymentId: string;
    mode: 'LIVE' | 'SANDBOX';
    instructions: string;
  } | null>(null);
  const [txRef, setTxRef] = useState('');

  if (!firebaseUser) {
    return (
      <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-section text-center flex flex-col items-center gap-4">
        <h1 className="font-headline text-headline-md">{t.checkout.signInTitle}</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          {t.checkout.signInDesc}
        </p>
        <button
          type="button"
          onClick={() => openAuthModal('login', 'CUSTOMER')}
          className="px-6 py-3 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg"
        >
          {t.checkout.signInBtn}
        </button>
      </div>
    );
  }

  if (cart.length === 0 && !pendingPayment) {
    return (
      <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-section text-center flex flex-col items-center gap-4">
        <h1 className="font-headline text-headline-md">{t.checkout.emptyTitle}</h1>
        <button
          type="button"
          onClick={() => navigate({ view: 'menu' })}
          className="px-6 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg"
        >
          {t.checkout.browseMenu}
        </button>
      </div>
    );
  }

  const subtotal = cart.reduce((sum, item) => {
    const addons = item.selectedAddons.reduce((a, b) => a + b.price, 0);
    return sum + (item.basePrice + addons) * item.quantity;
  }, 0);
  const deliveryFee =
    fulfillmentType === 'PICKUP' ? 0 : (kisiniaRestaurant.deliveryFee ?? 3500);
  const total = subtotal + deliveryFee;

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();
    if (!trimmedName || trimmedPhone.replace(/\D/g, '').length < 7) {
      const msg = 'Please enter your full name and a valid phone number so our kitchen can reach you.';
      setErrorMsg(msg);
      showToast(msg, 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const result = await placeOrder({
        fullName: trimmedName,
        phone: trimmedPhone,
        deliveryAddress:
          fulfillmentType === 'PICKUP'
            ? `Pickup at ${kisiniaRestaurant.name} (${kisiniaRestaurant.address})`
            : deliveryAddress.trim(),
        locationInstructions: locationInstructions.trim(),
        notes: orderNotes.trim(),
        paymentMethod,
        fulfillmentType,
      });
      if (!result) return;

      if (paymentMethod === 'CASH_ON_DELIVERY') {
        navigate({ view: 'tracking', orderId: result.orderId });
      } else {
        setPendingPayment(result);
        setTxRef(result.mode === 'SANDBOX' ? `SBX-CONF-${Date.now().toString().slice(-6)}` : '');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Checkout failed';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyPayment = async (outcome: 'VERIFIED' | 'FAILED') => {
    if (!pendingPayment) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await verifyPayment({
        paymentId: pendingPayment.paymentId,
        orderId: pendingPayment.orderId,
        transactionReference: txRef,
        outcome,
      });
      navigate({ view: 'tracking', orderId: pendingPayment.orderId });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification error');
    } finally {
      setSubmitting(false);
    }
  };

  if (pendingPayment) {
    return (
      <div className="max-w-xl mx-auto w-full px-4 sm:px-page-margin py-section">
        <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 sm:p-8 flex flex-col gap-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-headline text-headline-sm text-[#171414]">
              Complete Payment Verification
            </h1>
            <span className="font-label text-label-sm text-[#38251F]">
              {pendingPayment.mode} MODE
            </span>
          </div>

          <p className="font-body text-body-md text-light-on-surface-variant">
            {pendingPayment.instructions}
          </p>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-light-error-container text-light-on-error-container font-body text-body-sm">
              {errorMsg}
            </div>
          )}

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md">
              {pendingPayment.mode === 'SANDBOX'
                ? 'Sandbox Confirmation Reference'
                : 'Mobile Money / Transaction Reference'}
            </span>
            <input
              type="text"
              required
              minLength={6}
              value={txRef}
              onChange={(e) => setTxRef(e.target.value)}
              placeholder="Enter confirmation reference"
              className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-mono text-mono-md focus:border-[#38251F] focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap gap-3">
            {pendingPayment.mode === 'SANDBOX' ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleVerifyPayment('VERIFIED')}
                className="flex-1 py-3 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414] disabled:opacity-50"
              >
                {submitting ? 'Verifying...' : 'Confirm Sandbox Payment'}
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => navigate({ view: 'tracking', orderId: pendingPayment.orderId })}
                className="flex-1 py-3 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414]"
              >
                Track Order (Awaiting Provider Webhook)
              </button>
            )}
            <button
              type="button"
              disabled={submitting}
              onClick={() => navigate({ view: 'tracking', orderId: pendingPayment.orderId })}
              className="px-5 py-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-label text-label-md"
            >
              Verify Later on Tracking Page
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-6 sm:py-8 flex flex-col gap-6 sm:gap-8">
      <div className="border-b border-light-outline-variant pb-4">
        <h1 className="font-headline text-headline-lg text-[#171414]">{t.checkout.title}</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          {t.checkout.deliveryPaymentFor} {kisiniaRestaurant.name}
        </p>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-lg bg-light-error-container text-light-on-error-container font-body text-body-md">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Fulfillment Mode Toggle */}
          <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm text-[#171414]">
              {t.checkout.fulfillmentLabel}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFulfillmentType('DELIVERY')}
                className={`p-4 rounded-lg border text-left transition-colors ${
                  fulfillmentType === 'DELIVERY'
                    ? 'bg-[#38251F] text-[#FFF8F5] border-[#38251F]'
                    : 'bg-light-surface-container-low border-light-outline-variant text-[#171414]'
                }`}
              >
                <span className="font-title text-title-sm block">{t.checkout.deliveryOption}</span>
                <span
                  className={`font-body text-body-sm ${
                    fulfillmentType === 'DELIVERY' ? 'text-[#E8B8BC]' : 'text-[#5E4E4A]'
                  }`}
                >
                  {formatTZS(kisiniaRestaurant.deliveryFee ?? 3500)} · {kisiniaRestaurant.prepTime}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setFulfillmentType('PICKUP')}
                className={`p-4 rounded-lg border text-left transition-colors ${
                  fulfillmentType === 'PICKUP'
                    ? 'bg-[#38251F] text-[#FFF8F5] border-[#38251F]'
                    : 'bg-light-surface-container-low border-light-outline-variant text-[#171414]'
                }`}
              >
                <span className="font-title text-title-sm block">{t.checkout.pickupOption}</span>
                <span
                  className={`font-body text-body-sm ${
                    fulfillmentType === 'PICKUP' ? 'text-[#E8B8BC]' : 'text-[#5E4E4A]'
                  }`}
                >
                  TZS 0 · {kisiniaRestaurant.address}
                </span>
              </button>
            </div>
          </section>

          <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-5">
            <h2 className="font-headline text-headline-sm text-[#171414]">
              {t.checkout.deliveryInfo}
            </h2>

            {fulfillmentType === 'DELIVERY' && (userProfile?.savedAddresses?.length || 0) > 0 && (
              <div className="flex flex-wrap gap-2">
                {userProfile?.savedAddresses?.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setDeliveryAddress(a.address)}
                    className={`px-3 py-1.5 rounded-lg border font-label text-label-sm ${
                      deliveryAddress === a.address
                        ? 'bg-[#38251F] text-[#FFF8F5] border-[#38251F]'
                        : 'bg-light-surface-container-low border-light-outline-variant text-[#171414]'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">{t.checkout.recipientName}</span>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">{t.checkout.phone}</span>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-body text-body-md tabular-nums focus:bg-white focus:border-[#38251F] focus:outline-none"
                />
              </label>
            </div>

            {fulfillmentType === 'DELIVERY' ? (
              <>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">{t.checkout.streetAddress}</span>
                  <input
                    type="text"
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="e.g. Plot 42, Chole Road, Masaki, Dar es Salaam"
                    className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">{t.checkout.landmark}</span>
                  <input
                    type="text"
                    value={locationInstructions}
                    onChange={(e) => setLocationInstructions(e.target.value)}
                    placeholder="e.g. Gate color or nearby landmark"
                    className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
                  />
                </label>
              </>
            ) : (
              <div className="p-4 rounded-lg bg-[#FDF2EE] border border-light-outline-variant text-body-sm text-[#38251F]">
                Pickup Location: <strong>{kisiniaRestaurant.name}</strong> — {kisiniaRestaurant.address}
              </div>
            )}

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">{t.checkout.kitchenNotes}</span>
              <textarea
                rows={2}
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Any allergy notes or spice preferences..."
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
              />
            </label>
          </section>

          <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm text-[#171414]">
              {t.checkout.paymentMethod}
            </h2>

            {comingSoonNotice && (
              <div
                role="status"
                className="p-3.5 rounded-lg bg-[#FBECEF] border border-[#E8B8BC] text-[#38251F] font-body text-body-sm"
              >
                {comingSoonNotice}
              </div>
            )}

            <div className="flex flex-col gap-2">
              {PAYMENT_OPTIONS.map((opt) => {
                const providerMeta = serverHealth?.paymentProviders.find((p) => p.method === opt.code);
                const isLive = opt.code === 'CASH_ON_DELIVERY' || providerMeta?.mode === 'LIVE';
                const selected = paymentMethod === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => {
                      if (!isLive) {
                        setComingSoonNotice(
                          language === 'sw'
                            ? `${opt.label} inakuja hivi karibuni — API ya malipo bado haijaunganishwa. Tafadhali tumia Malipo Wakati wa Kupokea (Cash on Delivery) kwa sasa.`
                            : `${opt.label} is coming soon — our payment API integration is not live yet. Please use Cash on Delivery / Pickup for now.`
                        );
                        showToast(`${opt.label} — ${t.checkout.comingSoon}`, 'info');
                        return;
                      }
                      setComingSoonNotice(null);
                      setPaymentMethod(opt.code);
                    }}
                    className={`w-full text-left p-3.5 rounded-lg border flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-3 transition-colors ${
                      selected
                        ? 'bg-[#FBECEF] border-[#38251F]'
                        : isLive
                        ? 'bg-light-surface-container-low border-light-outline-variant hover:border-[#38251F]/50'
                        : 'bg-light-surface-container-low/70 border-light-outline-variant/80 hover:border-[#E8B8BC]'
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 ${
                          selected
                            ? 'border-[#38251F] bg-[#38251F]'
                            : 'border-light-outline bg-white'
                        }`}
                      >
                        {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                      <div className="min-w-0">
                        <span className="font-title text-title-sm text-[#171414] block">
                          {opt.code === 'CASH_ON_DELIVERY' && language === 'sw'
                            ? 'Malipo Wakati wa Kupokea (Cash on Delivery)'
                            : opt.label}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant block">
                          {isLive
                            ? opt.code === 'CASH_ON_DELIVERY' && language === 'sw'
                              ? 'Lipa kwa fedha taslimu ukipokea oda yako'
                              : opt.desc
                            : t.checkout.comingSoonShort}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`font-label text-label-sm shrink-0 ${
                        isLive ? 'text-[#1E7E4E]' : 'text-[#5E4E4A]'
                      }`}
                    >
                      {isLive ? t.checkout.available : t.checkout.comingSoon}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Summary */}
        <aside className="lg:col-span-5 bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-5 lg:sticky lg:top-24">
          <h2 className="font-headline text-headline-sm text-[#171414]">{t.checkout.orderSummary}</h2>
          <div className="divide-y divide-light-outline-variant max-h-72 overflow-y-auto">
            {cart.map((c) => {
              const unit = c.basePrice + c.selectedAddons.reduce((s, a) => s + a.price, 0);
              return (
                <div key={c.id} className="py-2.5 flex justify-between gap-2 text-body-sm">
                  <span>
                    {c.quantity}x {c.name}
                    {c.selectedAddons.length > 0 && ` (+${c.selectedAddons.length} extras)`}
                  </span>
                  <span className="font-mono tabular-nums font-medium shrink-0">
                    {formatTZS(unit * c.quantity)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="border-t border-light-outline-variant pt-3 flex flex-col gap-2 text-body-md">
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">{t.checkout.estSubtotal}</span>
              <span className="font-mono tabular-nums">{formatTZS(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">{t.cart.deliveryFee}</span>
              <span className="font-mono tabular-nums">{formatTZS(deliveryFee)}</span>
            </div>
            <div className="flex justify-between font-headline text-title-lg pt-2 border-t border-light-outline-variant">
              <span>{t.checkout.totalPayable}</span>
              <span className="font-mono text-[#38251F] tabular-nums">{formatTZS(total)}</span>
            </div>
          </div>

          <p className="font-body text-body-sm text-light-on-surface-variant">
            {t.checkout.verifiedNote}
          </p>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414] disabled:opacity-50"
          >
            {submitting ? t.checkout.submitting : t.checkout.placeOrder}
          </button>
        </aside>
      </form>
    </div>
  );
};
