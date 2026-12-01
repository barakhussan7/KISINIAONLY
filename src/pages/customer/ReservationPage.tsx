import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChefHat,
  Clock,
  Copy,
  Minus,
  Plus,
  Search,
  Trash2,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { formatTZS } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import {
  fetchReservationAvailability,
  lookupReservationViaServer,
} from '../../lib/api';
import { SafeImage } from '../../components/SafeImage';
import {
  Product,
  Reservation,
  ReservationAvailabilityResponse,
  ReservationStatus,
} from '../../types';

function getTodayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getNowLocalTimeHHMM(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function formatReadableDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getReservationStatusBadge(status: ReservationStatus): string {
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

export const ReservationPage: React.FC<{ initialReference?: string }> = ({ initialReference }) => {
  const {
    language,
    firebaseUser,
    userProfile,
    categories,
    products,
    kisiniaRestaurant,
    createReservation,
    cancelCustomerReservation,
    navigate,
    showToast,
  } = useStore();

  const isSw = language === 'sw';
  const [mode, setMode] = useState<'book' | 'lookup'>(initialReference ? 'lookup' : 'book');
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Step 1: Customer Details
  const [customerName, setCustomerName] = useState(
    userProfile?.fullName || firebaseUser?.displayName || ''
  );
  const [customerPhone, setCustomerPhone] = useState(userProfile?.phone || '');
  const [customerEmail, setCustomerEmail] = useState(
    userProfile?.email || firebaseUser?.email || ''
  );

  useEffect(() => {
    if (!customerName && (userProfile?.fullName || firebaseUser?.displayName)) {
      setCustomerName(userProfile?.fullName || firebaseUser?.displayName || '');
    }
    if (!customerPhone && userProfile?.phone) {
      setCustomerPhone(userProfile.phone);
    }
    if (!customerEmail && (userProfile?.email || firebaseUser?.email)) {
      setCustomerEmail(userProfile?.email || firebaseUser?.email || '');
    }
  }, [userProfile, firebaseUser, customerName, customerPhone, customerEmail]);

  // Step 2: Date & Arrival Time
  const todayIso = getTodayLocalIso();
  const [reservationDate, setReservationDate] = useState(todayIso);
  const [arrivalTime, setArrivalTime] = useState('');
  const [availability, setAvailability] = useState<ReservationAvailabilityResponse | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadAvailability = async () => {
      if (!reservationDate) return;
      setLoadingSlots(true);
      setSlotsError(null);
      try {
        const res = await fetchReservationAvailability({
          date: reservationDate,
          localDate: getTodayLocalIso(),
          localTime: getNowLocalTimeHHMM(),
        });
        if (!active) return;
        setAvailability(res);
        setArrivalTime((prev) => {
          const validPrev = res.slots.find((s) => s.time === prev && s.available);
          if (validPrev) return validPrev.time;
          const firstAvail = res.slots.find((s) => s.available);
          return firstAvail ? firstAvail.time : '';
        });
      } catch (err) {
        if (!active) return;
        setSlotsError(err instanceof Error ? err.message : 'Unable to check reservation hours');
      } finally {
        if (active) setLoadingSlots(false);
      }
    };
    void loadAvailability();
    return () => {
      active = false;
    };
  }, [reservationDate]);

  // Step 3: Guests
  const [partySize, setPartySize] = useState(2);
  const maxPartySize = availability?.maxPartySize ?? 20;

  // Step 4: Advance Food Selection (live Kisinia menu)
  const [preOrderMap, setPreOrderMap] = useState<Record<string, number>>({});
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [dishSearch, setDishSearch] = useState('');

  // Step 5: Notes & Submission
  const [customerNotes, setCustomerNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedReservation, setSubmittedReservation] = useState<Reservation | null>(null);

  // Lookup existing reservation state
  const [lookupRef, setLookupRef] = useState(initialReference || '');
  const [lookupContact, setLookupContact] = useState(
    userProfile?.phone || userProfile?.email || firebaseUser?.email || ''
  );
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookedUpReservation, setLookedUpReservation] = useState<Reservation | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  const selectedDishes = useMemo(() => {
    const items: Array<{ product: Product; quantity: number; lineTotal: number }> = [];
    for (const [productId, qty] of Object.entries(preOrderMap)) {
      if (qty <= 0) continue;
      const product = products.find((p) => p.id === productId);
      if (product) {
        items.push({
          product,
          quantity: qty,
          lineTotal: product.price * qty,
        });
      }
    }
    return items;
  }, [preOrderMap, products]);

  const estimatedFoodTotal = useMemo(
    () => selectedDishes.reduce((sum, line) => sum + line.lineTotal, 0),
    [selectedDishes]
  );

  const totalPreOrderCount = useMemo(
    () => selectedDishes.reduce((sum, line) => sum + line.quantity, 0),
    [selectedDishes]
  );

  const filteredMenuDishes = useMemo(() => {
    const q = dishSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategoryId !== 'ALL' && p.categoryId !== selectedCategoryId) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.description.toLowerCase().includes(q) &&
        !p.categoryName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [products, selectedCategoryId, dishSearch]);

  const adjustPreOrderQuantity = (productId: string, delta: number) => {
    setPreOrderMap((prev) => {
      const nextQty = Math.max(0, Math.min(50, (prev[productId] || 0) + delta));
      if (nextQty === 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return { ...prev, [productId]: nextQty };
    });
  };

  const removePreOrderItem = (productId: string) => {
    setPreOrderMap((prev) => {
      const copy = { ...prev };
      delete copy[productId];
      return copy;
    });
  };

  const validateStep = (targetStep: number): string | null => {
    if (targetStep >= 1) {
      if (customerName.trim().length < 2) {
        return isSw ? 'Tafadhali weka jina lako kamili.' : 'Please enter your full name.';
      }
      if (customerPhone.replace(/\D/g, '').length < 7) {
        return isSw
          ? 'Tafadhali weka namba ya simu sahihi.'
          : 'Please enter a valid phone number.';
      }
      if (customerEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
        return isSw
          ? 'Tafadhali weka barua pepe sahihi au iache wazi.'
          : 'Please enter a valid email address or leave it blank.';
      }
    }
    if (targetStep >= 2) {
      if (!reservationDate || reservationDate < getTodayLocalIso()) {
        return isSw
          ? 'Tafadhali chagua tarehe ya leo au ijayo.'
          : 'Please select today or a future reservation date.';
      }
      if (!availability?.enabled) {
        return isSw
          ? 'Uhifadhi wa meza umesitishwa kwa sasa.'
          : 'Table reservations are currently paused by the restaurant.';
      }
      if (availability.isDateBlocked) {
        return isSw
          ? 'Tarehe uliyochagua imefungwa kwa uhifadhi.'
          : 'Selected reservation date is closed for bookings.';
      }
      const selectedSlot = availability.slots.find((s) => s.time === arrivalTime);
      if (!arrivalTime || !selectedSlot || !selectedSlot.available) {
        return isSw
          ? 'Tafadhali chagua muda wa kuwasili unaopatikana.'
          : 'Please choose an available arrival time slot.';
      }
    }
    if (targetStep >= 3) {
      if (partySize < 1 || partySize > maxPartySize) {
        return isSw
          ? `Idadi ya wageni lazima iwe kati ya 1 na ${maxPartySize}.`
          : `Number of guests must be between 1 and ${maxPartySize}.`;
      }
    }
    return null;
  };

  const handleGoToStep = (next: 1 | 2 | 3 | 4 | 5) => {
    setFormError(null);
    if (next > step) {
      const err = validateStep(next - 1);
      if (err) {
        setFormError(err);
        return;
      }
    }
    setStep(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitReservation = async () => {
    setFormError(null);
    const err = validateStep(3);
    if (err) {
      setFormError(err);
      return;
    }
    setSubmitting(true);
    try {
      const created = await createReservation({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim() || undefined,
        reservationDate,
        arrivalTime,
        partySize,
        preOrderItems: selectedDishes.map((d) => ({
          productId: d.product.id,
          quantity: d.quantity,
        })),
        customerNotes: customerNotes.trim() || undefined,
        localDate: getTodayLocalIso(),
        localTime: getNowLocalTimeHHMM(),
      });
      setSubmittedReservation(created);
      setLookupRef(created.referenceNumber);
      setLookupContact(created.customerPhone);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (submitErr) {
      setFormError(
        submitErr instanceof Error ? submitErr.message : 'Could not submit reservation request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookedUpReservation(null);
    setShowCancelConfirm(false);
    setLookupBusy(true);
    try {
      const { reservation } = await lookupReservationViaServer({
        referenceNumber: lookupRef.trim(),
        contact: lookupContact.trim(),
      });
      setLookedUpReservation(reservation);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Reservation not found');
    } finally {
      setLookupBusy(false);
    }
  };

  const handleLookupCancel = async () => {
    if (!lookedUpReservation) return;
    setCancelling(true);
    try {
      const updated = await cancelCustomerReservation(lookedUpReservation.id, {
        reason: cancelReason.trim() || undefined,
        referenceNumber: lookupRef.trim(),
        contact: lookupContact.trim(),
      });
      setLookedUpReservation(updated);
      setShowCancelConfirm(false);
      setCancelReason('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not cancel reservation', 'error');
    } finally {
      setCancelling(false);
    }
  };

  const stepLabels = isSw
    ? ['Taarifa Zako', 'Tarehe & Muda', 'Idadi ya Watu', 'Chagua Chakula', 'Kagua & Tuma']
    : ['Your Details', 'Date & Time', 'Guests', 'Pre-Order Food', 'Review & Submit'];

  const copyReference = async (ref: string) => {
    try {
      await navigator.clipboard.writeText(ref);
      showToast(`Copied ${ref}`, 'info');
    } catch {
      showToast(`Reference: ${ref}`, 'info');
    }
  };

  const guestQuickCounts = [1, 2, 3, 4, 6, 8, 10, 12, 16].filter((n) => n <= maxPartySize);

  return (
    <div className="flex flex-col">
      {/* Kisinia Editorial Header Banner */}
      <section className="bg-[#38251F] text-[#FFF8F5] border-b border-[#E8B8BC]/25">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-page-margin py-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="flex flex-col gap-2 max-w-2xl">
            <span className="font-label text-label-md text-[#E8B8BC]">
              {kisiniaRestaurant.name} · {kisiniaRestaurant.area}
            </span>
            <h1 className="font-display text-display-md text-[#FFF8F5]">
              {isSw ? 'Weka Nafasi ya Meza Kisinia' : 'Reserve a Table at Kisinia'}
            </h1>
            <p className="font-body text-body-md text-[#EAD9D6] leading-relaxed">
              {isSw
                ? 'Chagua muda wako wa kuwasili, taja idadi ya wageni, na kama unapenda chagua vyakula vyako mapema ili vikute tayari.'
                : 'Reserve your table in Masaki in advance and optionally select your Kisinia meals beforehand so our kitchen prepares for your arrival.'}
            </p>
          </div>

          <div className="flex flex-wrap sm:inline-flex w-full sm:w-auto rounded-lg border border-[#E8B8BC]/30 bg-[#241916] p-1 self-start md:self-auto gap-1">
            <button
              type="button"
              onClick={() => {
                setMode('book');
                setFormError(null);
              }}
              className={`flex-1 sm:flex-initial px-3 sm:px-4 py-2 rounded-md font-label text-label-md transition-colors text-center sm:whitespace-nowrap ${
                mode === 'book'
                  ? 'bg-[#E8B8BC] text-[#171414]'
                  : 'text-[#EAD9D6] hover:text-white'
              }`}
            >
              {isSw ? 'Omba Nafasi' : 'Book a Table'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('lookup');
                setLookupError(null);
              }}
              className={`flex-1 sm:flex-initial px-3 sm:px-4 py-2 rounded-md font-label text-label-md transition-colors text-center sm:whitespace-nowrap ${
                mode === 'lookup'
                  ? 'bg-[#E8B8BC] text-[#171414]'
                  : 'text-[#EAD9D6] hover:text-white'
              }`}
            >
              {isSw ? 'Angalia Nafasi Yako' : 'Check Existing Reservation'}
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-page-margin py-8 sm:py-10">
        {mode === 'lookup' ? (
          <div className="max-w-3xl mx-auto flex flex-col gap-6">
            <form
              onSubmit={handleLookupSubmit}
              className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 sm:p-8 flex flex-col gap-5"
            >
              <div>
                <h2 className="font-headline text-headline-md text-[#171414]">
                  {isSw ? 'Fuatilia Hali ya Nafasi Yako' : 'Check Your Reservation Status'}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                  {isSw
                    ? 'Weka namba yako ya kumbukumbu (mfano KSR-2026-XXXX) pamoja na simu au barua pepe uliyotumia.'
                    : 'Enter your reservation reference number (e.g. KSR-2026-XXXX) together with the phone number or email on your booking.'}
                </p>
              </div>

              {lookupError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-light-error-container text-light-on-error-container font-body text-body-sm flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{lookupError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-[#171414]">
                    {isSw ? 'Namba ya Kumbukumbu' : 'Reference Number'}
                  </span>
                  <input
                    type="text"
                    required
                    value={lookupRef}
                    onChange={(e) => setLookupRef(e.target.value.toUpperCase())}
                    placeholder="KSR-2026-XXXX"
                    className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-mono text-body-md uppercase focus:bg-white focus:border-[#38251F] focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-[#171414]">
                    {isSw ? 'Simu au Barua Pepe' : 'Phone Number or Email'}
                  </span>
                  <input
                    type="text"
                    required
                    value={lookupContact}
                    onChange={(e) => setLookupContact(e.target.value)}
                    placeholder="+255 7XX XXX XXX"
                    className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={lookupBusy}
                  className="px-6 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414] disabled:opacity-50"
                >
                  {lookupBusy
                    ? isSw
                      ? 'Inatafuta...'
                      : 'Checking...'
                    : isSw
                    ? 'Angalia Hali'
                    : 'Find Reservation'}
                </button>
              </div>
            </form>

            {lookedUpReservation && (
              <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 sm:p-8 flex flex-col gap-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-light-outline-variant pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-title-md font-bold text-[#38251F]">
                        {lookedUpReservation.referenceNumber}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded font-label text-label-sm ${getReservationStatusBadge(
                          lookedUpReservation.status
                        )}`}
                      >
                        {lookedUpReservation.status}
                      </span>
                    </div>
                    <p className="font-body text-body-md text-[#171414] mt-1">
                      {lookedUpReservation.customerName} · {lookedUpReservation.customerPhone}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="font-title text-title-md text-[#171414]">
                      {formatReadableDate(lookedUpReservation.reservationDate)} ·{' '}
                      {lookedUpReservation.arrivalTime}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {lookedUpReservation.partySize}{' '}
                      {lookedUpReservation.partySize === 1 ? 'guest' : 'guests'}
                    </p>
                  </div>
                </div>

                {lookedUpReservation.status === 'PENDING' && (
                  <div className="rounded-lg border border-[#E6C78F] bg-[#FFF5E5] p-4 font-body text-body-sm text-[#7A4B00]">
                    Your reservation request is awaiting review by Kisinia Restaurant staff. Your table is not confirmed until staff change the status to CONFIRMED.
                  </div>
                )}

                {lookedUpReservation.rejectionReason && (
                  <div className="rounded-lg border border-light-error/30 bg-light-error-container p-4 font-body text-body-sm text-light-on-error-container">
                    <strong>Note:</strong> {lookedUpReservation.rejectionReason}
                  </div>
                )}

                {lookedUpReservation.preOrderItems.length > 0 && (
                  <div className="rounded-lg border border-light-outline-variant bg-[#FFF8F5] p-4 flex flex-col gap-2.5">
                    <span className="font-label text-label-md text-[#38251F]">
                      Pre-Ordered Meals
                    </span>
                    <div className="flex flex-col gap-1.5">
                      {lookedUpReservation.preOrderItems.map((item) => (
                        <div
                          key={item.productId}
                          className="flex items-center justify-between gap-3 text-body-sm"
                        >
                          <span className="text-[#171414]">
                            {item.quantity}x {item.name}
                          </span>
                          <span className="font-mono tabular-nums text-[#38251F]">
                            {formatTZS(item.lineTotal)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-light-outline-variant flex items-center justify-between font-title text-title-sm">
                      <span>Estimated Food Total</span>
                      <span className="font-mono tabular-nums text-[#38251F]">
                        {formatTZS(lookedUpReservation.estimatedFoodTotal)}
                      </span>
                    </div>
                  </div>
                )}

                {lookedUpReservation.notifications &&
                  lookedUpReservation.notifications.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <span className="font-label text-label-md text-[#5E4E4A] inline-flex items-center gap-1.5">
                        <Bell className="w-4 h-4 text-[#38251F]" />
                        Reservation Updates
                      </span>
                      <div className="flex flex-col gap-2">
                        {lookedUpReservation.notifications
                          .slice()
                          .reverse()
                          .map((notif) => (
                            <div
                              key={notif.id}
                              className="p-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-body-sm"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-label text-label-sm text-[#38251F]">
                                  {notif.title}
                                </span>
                                <span className="font-body text-[12px] text-light-on-surface-variant">
                                  {new Date(notif.createdAt).toLocaleString()}
                                </span>
                              </div>
                              <p className="text-[#171414] mt-0.5">{notif.message}</p>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                {!['COMPLETED', 'REJECTED', 'CANCELLED', 'NO-SHOW'].includes(
                  lookedUpReservation.status
                ) && (
                  <div className="pt-2 border-t border-light-outline-variant flex flex-col gap-3">
                    {!showCancelConfirm ? (
                      <button
                        type="button"
                        onClick={() => setShowCancelConfirm(true)}
                        className="self-start px-4 py-2 rounded-lg border border-light-error text-light-error font-label text-label-md hover:bg-light-error-container"
                      >
                        Request Cancellation
                      </button>
                    ) : (
                      <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-3">
                        <label className="flex flex-col gap-1">
                          <span className="font-label text-label-sm">
                            Optional cancellation reason
                          </span>
                          <input
                            type="text"
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="e.g. Change of schedule"
                            className="rounded-lg border border-light-outline-variant bg-white px-3 py-2 font-body text-body-sm"
                          />
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={cancelling}
                            onClick={handleLookupCancel}
                            className="px-4 py-2 rounded-lg bg-light-error text-white font-label text-label-sm disabled:opacity-50"
                          >
                            {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowCancelConfirm(false)}
                            className="px-4 py-2 rounded-lg border border-light-outline-variant bg-white font-label text-label-sm"
                          >
                            Keep Reservation
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : submittedReservation ? (
          /* Post-Submission Confirmation Screen */
          <div className="max-w-3xl mx-auto rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 sm:p-8 flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-light-outline-variant pb-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-8 h-8 text-[#38251F] shrink-0 mt-0.5" />
                <div>
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded font-label text-label-sm mb-2 ${getReservationStatusBadge(
                      submittedReservation.status
                    )}`}
                  >
                    {submittedReservation.status} — Awaiting Staff Confirmation
                  </span>
                  <h2 className="font-headline text-headline-md text-[#171414]">
                    {isSw
                      ? 'Ombi Lako la Nafasi Limepokelewa'
                      : 'Reservation Request Submitted'}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                    {isSw
                      ? 'Timu yetu ya Kisinia itakagua ombi lako na kuthibitisha upatikanaji wa meza. Hali ya nafasi itaonekana kwenye akaunti yako au kwa kutumia namba ya kumbukumbu.'
                      : 'Our Kisinia Restaurant team will review your request and confirm table availability. Keep your reference number below to check updates anytime.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#38251F] text-[#FFF8F5] p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="font-label text-label-sm text-[#E8B8BC] block">
                  {isSw ? 'Namba ya Kumbukumbu' : 'Reservation Reference Number'}
                </span>
                <span className="font-mono text-headline-sm font-bold tracking-wider">
                  {submittedReservation.referenceNumber}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void copyReference(submittedReservation.referenceNumber)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E8B8BC] text-[#171414] font-label text-label-md hover:bg-white"
              >
                <Copy className="w-4 h-4" />
                <span>{isSw ? 'Nakili Namba' : 'Copy Reference'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-light-outline-variant bg-[#FFF8F5] p-5 text-body-md">
              <div>
                <span className="font-label text-label-sm text-[#5E4E4A] block">Guest</span>
                <span className="font-title text-title-sm text-[#171414] block">
                  {submittedReservation.customerName}
                </span>
                <span className="text-body-sm text-light-on-surface-variant">
                  {submittedReservation.customerPhone}
                  {submittedReservation.customerEmail
                    ? ` · ${submittedReservation.customerEmail}`
                    : ''}
                </span>
              </div>
              <div>
                <span className="font-label text-label-sm text-[#5E4E4A] block">
                  Date, Time & Party Size
                </span>
                <span className="font-title text-title-sm text-[#171414] block">
                  {formatReadableDate(submittedReservation.reservationDate)} at{' '}
                  {submittedReservation.arrivalTime}
                </span>
                <span className="text-body-sm text-light-on-surface-variant">
                  {submittedReservation.partySize}{' '}
                  {submittedReservation.partySize === 1 ? 'person' : 'people'}
                </span>
              </div>
            </div>

            {submittedReservation.preOrderItems.length > 0 ? (
              <div className="rounded-xl border border-light-outline-variant p-5 flex flex-col gap-3">
                <h3 className="font-title text-title-md text-[#171414]">
                  Selected Meals in Advance ({submittedReservation.preOrderItems.length})
                </h3>
                <div className="flex flex-col gap-2">
                  {submittedReservation.preOrderItems.map((item) => (
                    <div
                      key={item.productId}
                      className="flex items-center justify-between gap-3 text-body-md"
                    >
                      <span>
                        {item.quantity}x {item.name}{' '}
                        <span className="text-body-sm text-light-on-surface-variant">
                          ({formatTZS(item.unitPrice)} each)
                        </span>
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-[#38251F]">
                        {formatTZS(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="pt-3 border-t border-light-outline-variant flex items-center justify-between font-title text-title-md">
                  <span>Estimated Food Cost</span>
                  <span className="font-mono font-bold tabular-nums text-[#38251F]">
                    {formatTZS(submittedReservation.estimatedFoodTotal)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-light-outline-variant p-4 font-body text-body-sm text-light-on-surface-variant">
                Table-only reservation — no meals were selected in advance. You may order from the Kisinia menu upon arrival.
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              {firebaseUser && (
                <button
                  type="button"
                  onClick={() => navigate({ view: 'account' })}
                  className="px-5 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414]"
                >
                  View in My Account
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setLookedUpReservation(submittedReservation);
                  setMode('lookup');
                }}
                className="px-5 py-2.5 rounded-lg border border-light-outline-variant bg-light-surface-container-low font-label text-label-lg text-[#171414] hover:bg-light-surface-container"
              >
                Check Status & Updates
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubmittedReservation(null);
                  setStep(1);
                  setPreOrderMap({});
                  setCustomerNotes('');
                }}
                className="px-5 py-2.5 rounded-lg border border-light-outline-variant font-label text-label-md text-light-on-surface-variant hover:text-[#171414]"
              >
                Make Another Reservation
              </button>
            </div>
          </div>
        ) : (
          /* 5-Step Guided Reservation Wizard */
          <div className="flex flex-col gap-6">
            {/* Interactive Step Progress Bar */}
            <nav
              aria-label="Reservation progress"
              className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-5 gap-2"
            >
              {stepLabels.map((label, idx) => {
                const sNum = (idx + 1) as 1 | 2 | 3 | 4 | 5;
                const isCurrent = step === sNum;
                const isCompleted = step > sNum;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => handleGoToStep(sNum)}
                    className={`flex items-center gap-2 sm:gap-2.5 px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-lg text-left transition-colors ${
                      sNum === 5 ? 'col-span-2 sm:col-span-1' : ''
                    } ${
                      isCurrent
                        ? 'bg-[#38251F] text-[#FFF8F5]'
                        : isCompleted
                        ? 'bg-[#FDF2EE] text-[#38251F] border border-[#E8B8BC]/60 hover:bg-[#F7E1E3]'
                        : 'bg-light-surface-container-low text-light-on-surface-variant hover:bg-light-surface-container'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded flex items-center justify-center font-mono text-label-sm shrink-0 ${
                        isCurrent
                          ? 'bg-[#E8B8BC] text-[#171414] font-bold'
                          : isCompleted
                          ? 'bg-[#38251F] text-[#FFF8F5]'
                          : 'bg-white border border-light-outline-variant text-[#171414]'
                      }`}
                    >
                      {sNum}
                    </span>
                    <span className="font-label text-label-sm leading-tight">{label}</span>
                  </button>
                );
              })}
            </nav>

            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-light-error/30 bg-light-error-container text-light-on-error-container px-5 py-3.5 font-body text-body-md flex items-start gap-2.5"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {/* STEP 1: Customer Information */}
            {step === 1 && (
              <section className="max-w-2xl mx-auto w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 sm:p-8 flex flex-col gap-5">
                <div>
                  <span className="font-label text-label-sm text-[#38251F]">Step 1 of 5</span>
                  <h2 className="font-headline text-headline-md text-[#171414]">
                    {isSw ? 'Taarifa za Mgeni' : 'Customer Information'}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                    {isSw
                      ? 'Weka jina na namba yako ya simu ili timu ya Kisinia iweze kuthibitisha meza yako.'
                      : 'Tell us who the table should be reserved for so Kisinia staff can identify your arrival.'}
                  </p>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-[#171414]">
                    {isSw ? 'Jina Kamili *' : 'Full Name *'}
                  </span>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Amina Hassan"
                    className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-3 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-[#171414]">
                    {isSw ? 'Namba ya Simu *' : 'Phone Number *'}
                  </span>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="e.g. +255 714 555 019"
                    className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-3 font-body text-body-md tabular-nums focus:bg-white focus:border-[#38251F] focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-[#171414]">
                    {isSw ? 'Barua Pepe (Hiari)' : 'Email Address (Optional)'}
                  </span>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-3 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
                  />
                </label>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleGoToStep(2)}
                    className="px-6 py-3 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414]"
                  >
                    {isSw ? 'Endelea: Tarehe & Muda' : 'Continue to Date & Time'}
                  </button>
                </div>
              </section>
            )}

            {/* STEP 2: Reservation Date & Time */}
            {step === 2 && (
              <section className="max-w-3xl mx-auto w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 sm:p-8 flex flex-col gap-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-light-outline-variant pb-4">
                  <div>
                    <span className="font-label text-label-sm text-[#38251F]">Step 2 of 5</span>
                    <h2 className="font-headline text-headline-md text-[#171414]">
                      {isSw ? 'Chagua Tarehe na Muda wa Kuwasili' : 'Reservation Date & Arrival Time'}
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                      {isSw
                        ? 'Tarehe na muda unaokuja tu ndio unaoruhusiwa.'
                        : 'Select a future arrival date and an available reservation time window.'}
                    </p>
                  </div>

                  <div className="rounded-lg border border-light-outline-variant bg-[#FFF8F5] px-4 py-2.5 text-body-sm">
                    <span className="font-label text-label-sm text-[#38251F] inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4" />
                      Available Reservation Hours
                    </span>
                    <p className="font-mono text-body-sm text-[#171414] mt-0.5 tabular-nums">
                      {availability
                        ? `${availability.openTime} – ${availability.closeTime}`
                        : '10:00 – 22:00'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-[#171414] inline-flex items-center gap-1.5">
                      <CalendarDays className="w-4 h-4 text-[#38251F]" />
                      {isSw ? 'Tarehe ya Kuwasili *' : 'Date of Arrival *'}
                    </span>
                    <input
                      type="date"
                      required
                      min={todayIso}
                      value={reservationDate}
                      onChange={(e) => setReservationDate(e.target.value)}
                      className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-4 py-3 font-mono text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
                    />
                  </label>

                  <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant px-4 py-3 text-body-sm text-light-on-surface-variant">
                    {availability?.slotCapacity && availability.slotCapacity > 0
                      ? `Table slots allow up to ${availability.slotCapacity} active bookings per arrival time.`
                      : 'All reservation requests are reviewed and confirmed directly by Kisinia staff.'}
                  </div>
                </div>

                {slotsError && (
                  <div className="p-3 rounded-lg bg-light-error-container text-light-on-error-container text-body-sm">
                    {slotsError}
                  </div>
                )}

                {loadingSlots ? (
                  <p className="font-body text-body-md text-light-on-surface-variant py-6">
                    Checking available reservation hours...
                  </p>
                ) : availability && !availability.enabled ? (
                  <div className="p-4 rounded-lg bg-light-error-container text-light-on-error-container text-body-md">
                    Online table reservations are temporarily paused by Kisinia Restaurant. Please call {kisiniaRestaurant.phone} or check back shortly.
                  </div>
                ) : availability && availability.isDateBlocked ? (
                  <div className="p-4 rounded-lg bg-light-error-container text-light-on-error-container text-body-md">
                    {formatReadableDate(reservationDate)} is closed for reservations. Please select another date.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    <span className="font-label text-label-md text-[#171414]">
                      {isSw ? 'Muda Unaopatikana *' : 'Select Expected Arrival Time *'}
                    </span>
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                      {(availability?.slots || []).map((slot) => {
                        const isSelected = arrivalTime === slot.time && slot.available;
                        return (
                          <button
                            key={slot.time}
                            type="button"
                            disabled={!slot.available}
                            title={slot.reason || `Arrive at ${slot.time}`}
                            onClick={() => setArrivalTime(slot.time)}
                            className={`py-2.5 px-3 rounded-lg border font-mono text-label-md tabular-nums transition-colors ${
                              isSelected
                                ? 'bg-[#38251F] border-[#38251F] text-[#FFF8F5] font-semibold'
                                : slot.available
                                ? 'bg-light-surface-container-low border-light-outline-variant text-[#171414] hover:border-[#38251F] hover:bg-[#FDF2EE]'
                                : 'bg-light-surface-container text-light-on-surface-variant/45 border-light-outline-variant/60 line-through cursor-not-allowed'
                            }`}
                          >
                            {slot.time}
                          </button>
                        );
                      })}
                    </div>
                    {availability && availability.slots.every((s) => !s.available) && (
                      <p className="font-body text-body-sm text-light-error mt-1">
                        No arrival times remain available on {formatReadableDate(reservationDate)}. Please pick a future date.
                      </p>
                    )}
                  </div>
                )}

                <div className="pt-3 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleGoToStep(1)}
                    className="px-5 py-2.5 rounded-lg border border-light-outline-variant font-label text-label-md hover:bg-light-surface-container-low"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGoToStep(3)}
                    className="flex-1 sm:flex-initial px-6 py-3 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414]"
                  >
                    {isSw ? 'Endelea: Idadi ya Wageni' : 'Continue to Guests'}
                  </button>
                </div>
              </section>
            )}

            {/* STEP 3: Number of Guests */}
            {step === 3 && (
              <section className="max-w-2xl mx-auto w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 sm:p-8 flex flex-col gap-6">
                <div>
                  <span className="font-label text-label-sm text-[#38251F]">Step 3 of 5</span>
                  <h2 className="font-headline text-headline-md text-[#171414] mt-1">
                    {isSw ? 'Watu wangapi wanakuja?' : 'How many people are coming?'}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                    Choose the total party size up to {maxPartySize} guests for online booking.
                  </p>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                  {guestQuickCounts.map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setPartySize(count)}
                      className={`py-3 px-4 rounded-lg border font-mono text-title-md tabular-nums transition-colors ${
                        partySize === count
                          ? 'bg-[#38251F] border-[#38251F] text-[#FFF8F5] font-bold'
                          : 'bg-light-surface-container-low border-light-outline-variant text-[#171414] hover:border-[#38251F]'
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div>

                <div className="rounded-xl border border-light-outline-variant bg-[#FFF8F5] p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Users className="w-6 h-6 text-[#38251F]" />
                    <div>
                      <span className="font-title text-title-md text-[#171414] block">
                        Exact Party Size
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        Adjust between 1 and {maxPartySize} guests
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      aria-label="Decrease guests"
                      onClick={() => setPartySize((n) => Math.max(1, n - 1))}
                      className="w-10 h-10 rounded-lg border border-light-outline-variant bg-white flex items-center justify-center hover:bg-light-surface-container"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={maxPartySize}
                      value={partySize}
                      onChange={(e) => {
                        const v = Math.floor(Number(e.target.value) || 1);
                        setPartySize(Math.max(1, Math.min(maxPartySize, v)));
                      }}
                      className="w-20 text-center rounded-lg border border-light-outline-variant bg-white py-2 font-mono text-title-md font-bold tabular-nums"
                    />
                    <button
                      type="button"
                      aria-label="Increase guests"
                      onClick={() => setPartySize((n) => Math.min(maxPartySize, n + 1))}
                      className="w-10 h-10 rounded-lg border border-light-outline-variant bg-white flex items-center justify-center hover:bg-light-surface-container"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleGoToStep(2)}
                    className="px-5 py-2.5 rounded-lg border border-light-outline-variant font-label text-label-md hover:bg-light-surface-container-low"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGoToStep(4)}
                    className="flex-1 sm:flex-initial px-6 py-3 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414]"
                  >
                    {isSw ? 'Endelea: Chagua Chakula' : 'Continue to Meal Selection'}
                  </button>
                </div>
              </section>
            )}

            {/* STEP 4: Select Food in Advance (Optional) */}
            {step === 4 && (
              <section className="flex flex-col gap-6">
                <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <span className="font-label text-label-sm text-[#38251F]">
                      Step 4 of 5 · Optional Advance Ordering
                    </span>
                    <h2 className="font-headline text-headline-md text-[#171414] mt-0.5">
                      {isSw
                        ? 'Je, ungependa kuchagua vyakula vyako mapema?'
                        : 'Would you like to choose your meals in advance?'}
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                      Browse our live Kisinia menu below to pre-select dishes for your table, or skip straight to review for a table-only reservation.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setPreOrderMap({});
                        handleGoToStep(5);
                      }}
                      className="px-4 py-2.5 rounded-lg border border-light-outline-variant bg-light-surface-container-low font-label text-label-md text-[#171414] hover:bg-light-surface-container"
                    >
                      Skip Food Selection (Table Only)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGoToStep(5)}
                      className="px-5 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414]"
                    >
                      {totalPreOrderCount > 0
                        ? `Review Booking (${totalPreOrderCount} items)`
                        : 'Continue to Review'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left: Kisinia Menu Browser */}
                  <div className="lg:col-span-8 flex flex-col gap-4">
                    <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-4 flex flex-col gap-3">
                      <div className="relative">
                        <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="search"
                          value={dishSearch}
                          onChange={(e) => setDishSearch(e.target.value)}
                          placeholder="Search Kisinia platters, grills, seafood, drinks..."
                          className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-low pl-10 pr-4 py-2.5 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedCategoryId('ALL')}
                          className={`px-3.5 py-1.5 rounded-lg font-label text-label-sm transition-colors ${
                            selectedCategoryId === 'ALL'
                              ? 'bg-[#38251F] text-[#FFF8F5]'
                              : 'bg-light-surface-container-low border border-light-outline-variant text-[#171414] hover:bg-light-surface-container'
                          }`}
                        >
                          All Menu ({products.length})
                        </button>
                        {categories
                          .filter((c) => c.active !== false)
                          .map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setSelectedCategoryId(cat.id)}
                              className={`px-3.5 py-1.5 rounded-lg font-label text-label-sm transition-colors ${
                                selectedCategoryId === cat.id
                                  ? 'bg-[#38251F] text-[#FFF8F5]'
                                  : 'bg-light-surface-container-low border border-light-outline-variant text-[#171414] hover:bg-light-surface-container'
                              }`}
                            >
                              {cat.name}
                            </button>
                          ))}
                      </div>
                    </div>

                    {filteredMenuDishes.length === 0 ? (
                      <div className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-8 text-center font-body text-body-md text-light-on-surface-variant">
                        No dishes match your filter. Try selecting "All Menu" or clearing your search.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {filteredMenuDishes.map((dish) => {
                          const qty = preOrderMap[dish.id] || 0;
                          return (
                            <article
                              key={dish.id}
                              className={`rounded-xl border bg-light-surface-container-lowest overflow-hidden flex flex-col justify-between transition-all ${
                                qty > 0
                                  ? 'border-[#38251F] ring-1 ring-[#38251F]/25'
                                  : 'border-light-outline-variant'
                              }`}
                            >
                              <div>
                                <div className="aspect-[16/10] w-full bg-light-surface-container overflow-hidden relative">
                                  <SafeImage
                                    src={dish.image}
                                    alt={dish.name}
                                    className="w-full h-full object-cover"
                                  />
                                  {!dish.available && (
                                    <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded bg-[#171414]/85 text-white font-label text-label-sm">
                                      Sold Out
                                    </span>
                                  )}
                                </div>
                                <div className="p-4 flex flex-col gap-1.5">
                                  <span className="font-label text-label-sm text-[#5E4E4A]">
                                    {dish.categoryName}
                                  </span>
                                  <h3 className="font-headline text-headline-sm text-[#171414]">
                                    {dish.name}
                                  </h3>
                                  <p className="font-body text-body-sm text-light-on-surface-variant line-clamp-2">
                                    {dish.description}
                                  </p>
                                </div>
                              </div>

                              <div className="px-4 pb-4 pt-3 border-t border-light-outline-variant flex items-center justify-between gap-3">
                                <span className="font-mono text-title-md font-semibold text-[#38251F] tabular-nums">
                                  {formatTZS(dish.price)}
                                </span>

                                {!dish.available ? (
                                  <span className="font-label text-label-sm text-light-on-surface-variant">
                                    Unavailable
                                  </span>
                                ) : qty === 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => adjustPreOrderQuantity(dish.id, 1)}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-sm hover:bg-[#171414]"
                                  >
                                    <Plus className="w-4 h-4" />
                                    <span>Select</span>
                                  </button>
                                ) : (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      aria-label={`Decrease ${dish.name}`}
                                      onClick={() => adjustPreOrderQuantity(dish.id, -1)}
                                      className="w-8 h-8 rounded-lg border border-light-outline-variant bg-light-surface-container-low flex items-center justify-center hover:bg-light-surface-container"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="w-7 text-center font-mono text-label-lg font-bold tabular-nums">
                                      {qty}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label={`Increase ${dish.name}`}
                                      onClick={() => adjustPreOrderQuantity(dish.id, 1)}
                                      className="w-8 h-8 rounded-lg bg-[#38251F] text-[#FFF8F5] flex items-center justify-center hover:bg-[#171414]"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Remove ${dish.name}`}
                                      onClick={() => removePreOrderItem(dish.id)}
                                      className="w-8 h-8 rounded-lg text-light-error hover:bg-light-error-container flex items-center justify-center ml-1"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Right: Live Reservation Food Summary */}
                  <aside className="lg:col-span-4 lg:sticky lg:top-24 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
                      <div className="flex items-center gap-2">
                        <UtensilsCrossed className="w-5 h-5 text-[#38251F]" />
                        <h3 className="font-headline text-headline-sm text-[#171414]">
                          Reservation Food Summary
                        </h3>
                      </div>
                      {selectedDishes.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setPreOrderMap({})}
                          className="font-label text-label-sm text-light-error hover:underline"
                        >
                          Clear all
                        </button>
                      )}
                    </div>

                    {selectedDishes.length === 0 ? (
                      <div className="py-4 text-center flex flex-col items-center gap-2">
                        <ChefHat className="w-8 h-8 text-[#E8B8BC]" />
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          No advance dishes selected yet. Select dishes on the left or continue for a table-only reservation.
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3">
                        {selectedDishes.map(({ product, quantity, lineTotal }) => (
                          <div
                            key={product.id}
                            className="p-3 rounded-lg bg-[#FFF8F5] border border-light-outline-variant flex flex-col gap-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="font-title text-title-sm text-[#171414] block">
                                  {product.name}
                                </span>
                                <span className="font-mono text-body-sm text-light-on-surface-variant tabular-nums">
                                  {formatTZS(product.price)} each
                                </span>
                              </div>
                              <button
                                type="button"
                                aria-label={`Remove ${product.name}`}
                                onClick={() => removePreOrderItem(product.id)}
                                className="text-light-error hover:bg-light-error-container p-1 rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => adjustPreOrderQuantity(product.id, -1)}
                                  className="w-7 h-7 rounded border border-light-outline-variant bg-white flex items-center justify-center"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-6 text-center font-mono text-label-md font-bold tabular-nums">
                                  {quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => adjustPreOrderQuantity(product.id, 1)}
                                  className="w-7 h-7 rounded border border-light-outline-variant bg-white flex items-center justify-center"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                              <span className="font-mono text-label-lg font-semibold text-[#38251F] tabular-nums">
                                {formatTZS(lineTotal)}
                              </span>
                            </div>
                          </div>
                        ))}

                        <div className="pt-3 border-t border-light-outline-variant flex items-center justify-between">
                          <span className="font-title text-title-md text-[#171414]">
                            Estimated Food Cost
                          </span>
                          <span className="font-mono text-title-lg font-bold text-[#38251F] tabular-nums">
                            {formatTZS(estimatedFoodTotal)}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="pt-2 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => handleGoToStep(5)}
                        className="w-full py-3 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414]"
                      >
                        Continue to Summary & Notes
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGoToStep(3)}
                        className="w-full py-2.5 rounded-lg border border-light-outline-variant font-label text-label-md hover:bg-light-surface-container-low"
                      >
                        Back to Guests
                      </button>
                    </div>
                  </aside>
                </div>
              </section>
            )}

            {/* STEP 5: Additional Notes & Final Summary */}
            {step === 5 && (
              <section className="max-w-3xl mx-auto w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-6 sm:p-8 flex flex-col gap-6">
                <div>
                  <span className="font-label text-label-sm text-[#38251F]">Step 5 of 5</span>
                  <h2 className="font-headline text-headline-md text-[#171414]">
                    {isSw
                      ? 'Maelezo ya Ziada na Uhakiki wa Mwisho'
                      : 'Additional Notes & Final Review'}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                    Review every detail below before submitting your reservation request to Kisinia staff.
                  </p>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-[#171414]">
                    Special Requests / Occasion Notes (Optional)
                  </span>
                  <textarea
                    rows={3}
                    maxLength={800}
                    value={customerNotes}
                    onChange={(e) => setCustomerNotes(e.target.value)}
                    placeholder="e.g. Birthday celebration, garden courtyard seating if available, allergies, mild spice..."
                    className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3.5 font-body text-body-md focus:bg-white focus:border-[#38251F] focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-xl border border-light-outline-variant bg-[#FFF8F5] p-4 flex flex-col justify-between gap-2">
                    <div>
                      <span className="font-label text-label-sm text-[#5E4E4A]">Customer</span>
                      <p className="font-title text-title-sm text-[#171414] mt-1">
                        {customerName}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                        {customerPhone}
                      </p>
                      {customerEmail && (
                        <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                          {customerEmail}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleGoToStep(1)}
                      className="self-start font-label text-label-sm text-[#38251F] hover:underline"
                    >
                      Edit details
                    </button>
                  </div>

                  <div className="rounded-xl border border-light-outline-variant bg-[#FFF8F5] p-4 flex flex-col justify-between gap-2">
                    <div>
                      <span className="font-label text-label-sm text-[#5E4E4A]">
                        Arrival Date & Time
                      </span>
                      <p className="font-title text-title-sm text-[#171414] mt-1">
                        {formatReadableDate(reservationDate)}
                      </p>
                      <p className="font-mono text-title-sm font-bold text-[#38251F] tabular-nums">
                        {arrivalTime}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleGoToStep(2)}
                      className="self-start font-label text-label-sm text-[#38251F] hover:underline"
                    >
                      Change date/time
                    </button>
                  </div>

                  <div className="rounded-xl border border-light-outline-variant bg-[#FFF8F5] p-4 flex flex-col justify-between gap-2">
                    <div>
                      <span className="font-label text-label-sm text-[#5E4E4A]">Party Size</span>
                      <p className="font-headline text-headline-sm text-[#171414] mt-1 tabular-nums">
                        {partySize} {partySize === 1 ? 'Guest' : 'Guests'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleGoToStep(3)}
                      className="self-start font-label text-label-sm text-[#38251F] hover:underline"
                    >
                      Edit guests
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-light-outline-variant p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-title text-title-md text-[#171414]">
                      Advance Food Selection
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleGoToStep(4)}
                      className="font-label text-label-sm text-[#38251F] hover:underline"
                    >
                      {selectedDishes.length > 0 ? 'Modify dishes' : '+ Add dishes'}
                    </button>
                  </div>

                  {selectedDishes.length === 0 ? (
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Table reservation only — no meals pre-selected.
                    </p>
                  ) : (
                    <>
                      <div className="flex flex-col gap-2">
                        {selectedDishes.map(({ product, quantity, lineTotal }) => (
                          <div
                            key={product.id}
                            className="flex items-center justify-between gap-3 text-body-md"
                          >
                            <span>
                              {quantity}x {product.name}{' '}
                              <span className="text-body-sm text-light-on-surface-variant">
                                ({formatTZS(product.price)})
                              </span>
                            </span>
                            <span className="font-mono font-semibold text-[#38251F] tabular-nums">
                              {formatTZS(lineTotal)}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="pt-3 border-t border-light-outline-variant flex items-center justify-between font-title text-title-md">
                        <span>Total Estimated Food Cost</span>
                        <span className="font-mono font-bold text-[#38251F] tabular-nums">
                          {formatTZS(estimatedFoodTotal)}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                <div className="rounded-lg border border-[#E6C78F] bg-[#FFF5E5] p-4 font-body text-body-sm text-[#7A4B00]">
                  Submitting sends your request with status <strong>PENDING</strong>. Your reservation is confirmed only once reviewed and approved by Kisinia Restaurant staff.
                </div>

                <div className="pt-2 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleGoToStep(4)}
                    className="px-5 py-2.5 rounded-lg border border-light-outline-variant font-label text-label-md hover:bg-light-surface-container-low"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmitReservation}
                    className="px-7 py-3.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-lg hover:bg-[#171414] disabled:opacity-50"
                  >
                    {submitting
                      ? isSw
                        ? 'Inatuma Ombi...'
                        : 'Submitting Reservation...'
                      : isSw
                      ? 'Tuma Ombi la Nafasi'
                      : 'Submit Reservation'}
                  </button>
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
