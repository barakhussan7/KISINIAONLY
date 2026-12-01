import React, { useEffect, useState } from 'react';
import { AlertCircle, Bell, CalendarDays, RefreshCw, UserCircle2, Users } from 'lucide-react';
import { formatTZS } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import { SafeImage } from '../../components/SafeImage';
import { ImageUploader } from '../../components/ImageUploader';
import type { Reservation, ReservationStatus } from '../../types';

function getReservationStatusClass(status: ReservationStatus): string {
  switch (status) {
    case 'PENDING':
      return 'bg-[#FFF5E5] text-[#7A4B00] border border-[#E6C78F]';
    case 'CONFIRMED':
      return 'bg-[#E6F4EC] text-[#175B38] border border-[#1E7E4E]/30';
    case 'ARRIVED':
      return 'bg-[#E8F4FD] text-[#0C4A6E] border border-[#BAE6FD]';
    case 'COMPLETED':
      return 'bg-[#F3EFEA] text-[#38251F] border border-[#D4C3BD]';
    case 'REJECTED':
    case 'CANCELLED':
    case 'NO-SHOW':
    default:
      return 'bg-light-error-container text-light-on-error-container border border-light-error/25';
  }
}

export const AccountPage: React.FC = () => {
  const {
    language,
    setLanguage,
    t,
    authReady,
    firebaseUser,
    userProfile,
    isAdmin,
    orders,
    ordersError,
    reservations,
    refreshCustomerServerOrders,
    openAuthModal,
    updateCustomerProfile,
    addSavedAddress,
    setDefaultAddress,
    reorderPastOrder,
    cancelCustomerReservation,
    sendVerificationEmail,
    verificationCooldownSec,
    refreshAuthSession,
    logout,
    navigate,
  } = useStore();

  const [fullName, setFullName] = useState(userProfile?.fullName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [newLabel, setNewLabel] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelBusy, setCancelBusy] = useState(false);
  const [refreshingOrders, setRefreshingOrders] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setFullName((prev) => prev || userProfile.fullName || '');
      setPhone((prev) => prev || userProfile.phone || '');
    }
  }, [userProfile]);

  useEffect(() => {
    if (!firebaseUser?.uid) return;
    setRefreshingOrders(true);
    void refreshCustomerServerOrders().finally(() => {
      setRefreshingOrders(false);
    });
  }, [firebaseUser?.uid, refreshCustomerServerOrders]);

  if (!authReady && !firebaseUser) {
    return (
      <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-section text-center flex flex-col items-center gap-3">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Restoring your Kisinia account...
        </p>
      </div>
    );
  }

  if (!firebaseUser || !userProfile) {
    return (
      <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-section text-center flex flex-col items-center gap-4">
        <UserCircle2 className="w-12 h-12 text-[#38251F]" />
        <h1 className="font-headline text-headline-md">{t.account.signInTitle}</h1>
        <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
          {t.account.signInDesc}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => openAuthModal('login', 'CUSTOMER')}
            className="px-6 py-3 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg"
          >
            {t.account.signIn}
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('signup', 'CUSTOMER')}
            className="px-6 py-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-label text-label-lg"
          >
            {t.account.createAccount}
          </button>
        </div>
      </div>
    );
  }

  const myOrders = orders.filter((o) => o.customerId === firebaseUser.uid);
  const myReservations = reservations.filter((r) => r.customerId === firebaseUser.uid);
  const todayIso = new Date().toISOString().slice(0, 10);
  const upcomingReservations = myReservations.filter(
    (r) =>
      r.reservationDate >= todayIso &&
      ['PENDING', 'CONFIRMED', 'ARRIVED'].includes(r.status)
  );
  const pastReservations = myReservations.filter(
    (r) => !upcomingReservations.some((u) => u.id === r.id)
  );
  const addresses = userProfile.savedAddresses || [];

  const handleCancelReservation = async (res: Reservation) => {
    setCancelBusy(true);
    try {
      await cancelCustomerReservation(res.id, {
        reason: cancelReason.trim() || undefined,
      });
      setCancellingId(null);
      setCancelReason('');
    } finally {
      setCancelBusy(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateCustomerProfile({
      fullName: fullName.trim() || userProfile.fullName,
      phone: phone.trim(),
    });
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim() || !newAddress.trim()) return;
    await addSavedAddress(newLabel, newAddress);
    setNewLabel('');
    setNewAddress('');
  };

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-6 sm:py-8 flex flex-col gap-6 sm:gap-8">
      {/* Header */}
      <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          {userProfile.profileImage ? (
            <SafeImage
              src={userProfile.profileImage}
              alt={userProfile.fullName}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border border-light-outline-variant shrink-0"
            />
          ) : (
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#38251F] text-[#FFF8F5] font-headline text-headline-sm flex items-center justify-center shrink-0">
              {userProfile.fullName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-headline text-headline-md text-[#171414] break-words">
              {userProfile.fullName}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant break-all">
              {userProfile.email}
              {isAdmin && ' · Kisinia Staff'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate({ view: 'manage', tab: 'dashboard' })}
              className="px-4 py-2 rounded-lg bg-[#E8B8BC] text-[#171414] font-label text-label-md hover:bg-[#38251F] hover:text-[#FFF8F5] transition-colors"
            >
              {t.account.openManage}
            </button>
          )}
          <button
            type="button"
            onClick={() => void logout()}
            className="px-4 py-2 rounded-lg bg-light-error-container text-light-on-error-container font-label text-label-md"
          >
            {t.account.logOut}
          </button>
        </div>
      </div>

      {!firebaseUser.emailVerified && (
        <div className="bg-[#FFF5E5] rounded-xl border border-[#E6C78F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="font-body text-body-sm text-[#7A4B00]">
            Your email address is not verified yet. Verify your email or sign in with Google to keep your account recovery active.
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={verificationCooldownSec > 0}
              onClick={() => void sendVerificationEmail()}
              className="px-3.5 py-1.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-sm disabled:opacity-50"
            >
              {verificationCooldownSec > 0
                ? `Resend in ${verificationCooldownSec}s`
                : 'Send Verification Email'}
            </button>
            <button
              type="button"
              onClick={() => void refreshAuthSession()}
              className="px-3.5 py-1.5 rounded-lg bg-white border border-[#E6C78F] text-[#38251F] font-label text-label-sm"
            >
              Refresh Session
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Profile Info, Language & Avatar */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 flex flex-col gap-3">
            <h2 className="font-headline text-headline-sm">{t.account.languagePreference}</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {t.account.languageHint}
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`py-2.5 px-4 rounded-lg border font-label text-label-md transition-colors ${
                  language === 'en'
                    ? 'bg-[#38251F] text-[#FFF8F5] border-[#38251F]'
                    : 'bg-light-surface-container-low border-light-outline-variant text-[#171414] hover:bg-light-surface-container'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('sw')}
                className={`py-2.5 px-4 rounded-lg border font-label text-label-md transition-colors ${
                  language === 'sw'
                    ? 'bg-[#38251F] text-[#FFF8F5] border-[#38251F]'
                    : 'bg-light-surface-container-low border-light-outline-variant text-[#171414] hover:bg-light-surface-container'
                }`}
              >
                Kiswahili
              </button>
            </div>
          </section>

          <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm">{t.account.personalDetails}</h2>
            <ImageUploader
              label="Profile Photo (Private Supabase Storage · Max 3 MB)"
              bucket="customer-avatars"
              currentUrl={userProfile.profileImage}
              currentPath={userProfile.profileImagePath}
              aspectClass="h-32 w-32 rounded-full"
              onUploaded={async (res) => {
                await updateCustomerProfile({
                  profileImage: res.url,
                  profileImagePath: res.path,
                });
              }}
              onDeleted={async () => {
                await updateCustomerProfile({
                  profileImage: '',
                  profileImagePath: '',
                });
              }}
            />

            <form onSubmit={handleProfileSave} className="flex flex-col gap-4 pt-2">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">{t.account.fullName}</span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">{t.account.phone}</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-body text-body-md tabular-nums focus:bg-white focus:border-[#38251F] focus:outline-none"
                />
              </label>
              <button
                type="submit"
                className="self-start px-6 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414]"
              >
                {t.account.saveChanges}
              </button>
            </form>
          </section>

          <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm">{t.account.savedAddresses}</h2>
            {addresses.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {t.account.noAddresses}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="p-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-title text-title-sm block">{addr.label}</span>
                      <span className="font-body text-body-sm text-light-on-surface-variant break-words">
                        {addr.address}
                      </span>
                    </div>
                    {addr.isDefault ? (
                      <span className="font-label text-label-sm text-[#38251F] shrink-0">
                        {t.account.defaultBadge}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void setDefaultAddress(addr.id)}
                        className="font-label text-label-sm text-[#38251F] hover:underline shrink-0"
                      >
                        {t.account.setDefault}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddAddress} className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant">
              <input
                type="text"
                placeholder="Label (e.g. Home · Masaki)"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
              />
              <input
                type="text"
                placeholder="Street / Plot / Area"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
              />
              <button
                type="submit"
                className="self-start px-4 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-label text-label-md hover:bg-light-surface-container"
              >
                {t.account.addAddress}
              </button>
            </form>
          </section>
        </div>

        {/* Reservations & Order History */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* My Table Reservations */}
          <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-headline text-headline-sm">
                {t.account.myReservations} ({myReservations.length})
              </h2>
              <button
                type="button"
                onClick={() => navigate({ view: 'reserve' })}
                className="px-4 py-2 rounded-lg bg-[#E8B8BC] text-[#171414] font-label text-label-sm hover:bg-[#38251F] hover:text-[#FFF8F5] transition-colors"
              >
                {t.nav.reserve}
              </button>
            </div>

            {myReservations.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant">
                {t.account.noReservations}
              </p>
            ) : (
              <div className="flex flex-col gap-4">
                {[...upcomingReservations, ...pastReservations].map((res) => {
                  const latestNotif =
                    res.notifications && res.notifications.length > 0
                      ? res.notifications[res.notifications.length - 1]
                      : null;
                  const canCancel = ['PENDING', 'CONFIRMED', 'ARRIVED'].includes(res.status);
                  const isCancellingThis = cancellingId === res.id;

                  return (
                    <article
                      key={res.id}
                      className="p-4 rounded-xl border border-light-outline-variant bg-[#FFF8F5] flex flex-col gap-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-mono-md font-semibold text-[#38251F]">
                              {res.referenceNumber}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded font-label text-label-sm ${getReservationStatusClass(
                                res.status
                              )}`}
                            >
                              {res.status}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-4 mt-1.5 text-body-sm text-[#171414]">
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              <CalendarDays className="w-4 h-4 text-[#38251F]" />
                              {res.reservationDate} · {res.arrivalTime}
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-[#5E4E4A]">
                              <Users className="w-4 h-4 text-[#38251F]" />
                              {res.partySize} {res.partySize === 1 ? 'guest' : 'guests'}
                            </span>
                          </div>
                        </div>

                        {canCancel && !isCancellingThis && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancellingId(res.id);
                              setCancelReason('');
                            }}
                            className="px-3.5 py-1.5 rounded-lg border border-light-error text-light-error font-label text-label-sm hover:bg-light-error-container"
                          >
                            Request Cancellation
                          </button>
                        )}
                      </div>

                      {latestNotif && (
                        <div className="rounded-lg bg-white border border-light-outline-variant p-3 text-body-sm flex items-start gap-2">
                          <Bell className="w-4 h-4 text-[#38251F] shrink-0 mt-0.5" />
                          <div>
                            <span className="font-label text-label-sm text-[#38251F] block">
                              {latestNotif.title}
                            </span>
                            <span className="text-[#171414]">{latestNotif.message}</span>
                          </div>
                        </div>
                      )}

                      {res.preOrderItems.length > 0 && (
                        <div className="pt-2 border-t border-light-outline-variant text-body-sm flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[#171414]">
                            <strong>Pre-ordered:</strong>{' '}
                            {res.preOrderItems
                              .map((i) => `${i.quantity}x ${i.name}`)
                              .join(', ')}
                          </span>
                          <span className="font-mono font-semibold text-[#38251F] tabular-nums">
                            Est. {formatTZS(res.estimatedFoodTotal)}
                          </span>
                        </div>
                      )}

                      {isCancellingThis && (
                        <div className="rounded-lg border border-light-outline-variant bg-white p-3 flex flex-col gap-2.5">
                          <input
                            type="text"
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="Optional cancellation reason..."
                            className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={cancelBusy}
                              onClick={() => void handleCancelReservation(res)}
                              className="px-4 py-1.5 rounded-lg bg-light-error text-white font-label text-label-sm disabled:opacity-50"
                            >
                              {cancelBusy ? 'Cancelling...' : 'Confirm Cancel'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setCancellingId(null)}
                              className="px-3.5 py-1.5 rounded-lg border border-light-outline-variant font-label text-label-sm"
                            >
                              Keep
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-headline text-headline-sm">
                {t.account.orderHistory} ({myOrders.length})
              </h2>
              <button
                type="button"
                disabled={refreshingOrders}
                onClick={() => {
                  setRefreshingOrders(true);
                  void refreshCustomerServerOrders().finally(() => {
                    setRefreshingOrders(false);
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container-low disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshingOrders ? 'animate-spin' : ''}`} />
                <span>{refreshingOrders ? 'Refreshing...' : 'Refresh Orders'}</span>
              </button>
            </div>

            {ordersError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-light-error-container text-light-on-error-container font-body text-body-sm flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{ordersError}</span>
              </div>
            )}

            {myOrders.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant">
                {t.account.noOrders}
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {myOrders.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 rounded-lg border border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-body-sm">
                        <span className="font-mono text-mono-md text-[#38251F]">
                          {order.orderNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-label text-label-sm text-[#5E4E4A]">
                          {order.orderStatus}
                        </span>
                      </div>
                      <h3 className="font-title text-title-md text-[#171414] break-words">
                        {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                      </h3>
                      <p className="font-mono text-body-sm text-light-on-surface-variant tabular-nums">
                        {formatTZS(order.total)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => navigate({ view: 'tracking', orderId: order.id })}
                        className="px-4 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-sm"
                      >
                        {t.account.track}
                      </button>
                      <button
                        type="button"
                        onClick={() => reorderPastOrder(order)}
                        className="px-4 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm"
                      >
                        {t.account.reorder}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
