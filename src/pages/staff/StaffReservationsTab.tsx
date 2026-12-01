import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  Clock,
  Edit3,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Settings2,
  User,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { formatTZS } from '../../data/seedData';
import { useStore } from '../../context/StoreContext';
import { Reservation, ReservationStatus } from '../../types';

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatTs(iso?: string): string {
  if (!iso) return 'Just now';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getStatusClasses(status: ReservationStatus): string {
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

export const StaffReservationsTab: React.FC = () => {
  const {
    reservations,
    platformSettings,
    savePlatformSettings,
    updateStaffReservationDetails,
  } = useStore();

  const todayIso = getTodayIso();
  const [filterTab, setFilterTab] = useState<'pending' | 'today' | 'upcoming' | 'all' | 'closed'>(
    'pending'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [showConfig, setShowConfig] = useState(false);

  // Availability Config State
  const [resEnabled, setResEnabled] = useState(platformSettings.reservationEnabled !== false);
  const [openTime, setOpenTime] = useState(platformSettings.reservationOpenTime || '10:00');
  const [closeTime, setCloseTime] = useState(platformSettings.reservationCloseTime || '22:00');
  const [intervalMins, setIntervalMins] = useState(
    String(platformSettings.reservationSlotIntervalMinutes ?? 30)
  );
  const [maxParty, setMaxParty] = useState(
    String(platformSettings.reservationMaxPartySize ?? 20)
  );
  const [slotCapacity, setSlotCapacity] = useState(
    String(platformSettings.reservationSlotCapacity ?? 0)
  );
  const [blockedDates, setBlockedDates] = useState<string[]>(
    platformSettings.blockedReservationDates || []
  );
  const [blockedSlots, setBlockedSlots] = useState<string[]>(
    platformSettings.blockedReservationSlots || []
  );
  const [newBlockedDate, setNewBlockedDate] = useState('');
  const [newSlotDate, setNewSlotDate] = useState(todayIso);
  const [newSlotTime, setNewSlotTime] = useState('19:00');
  const [savingConfig, setSavingConfig] = useState(false);

  // Reject / Cancel Modal
  const [reasonModal, setReasonModal] = useState<{
    reservation: Reservation;
    nextStatus: 'REJECTED' | 'CANCELLED';
  } | null>(null);
  const [actionReason, setActionReason] = useState('');

  // Edit Reservation Modal
  const [editTarget, setEditTarget] = useState<Reservation | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editPartySize, setEditPartySize] = useState('2');
  const [editStatus, setEditStatus] = useState<ReservationStatus>('PENDING');
  const [editCustomerNotes, setEditCustomerNotes] = useState('');
  const [editStaffNotes, setEditStaffNotes] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const stats = useMemo(() => {
    const total = reservations.length;
    const pending = reservations.filter((r) => r.status === 'PENDING').length;
    const confirmed = reservations.filter((r) => r.status === 'CONFIRMED').length;
    const todayCount = reservations.filter(
      (r) => r.reservationDate === todayIso && !['REJECTED', 'CANCELLED'].includes(r.status)
    ).length;
    const upcoming = reservations.filter(
      (r) =>
        r.reservationDate >= todayIso &&
        ['PENDING', 'CONFIRMED', 'ARRIVED'].includes(r.status)
    ).length;
    const closedCancelled = reservations.filter((r) =>
      ['REJECTED', 'CANCELLED', 'NO-SHOW'].includes(r.status)
    ).length;
    return { total, pending, confirmed, todayCount, upcoming, closedCancelled };
  }, [reservations, todayIso]);

  const filteredReservations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reservations
      .filter((r) => {
        if (filterTab === 'pending' && r.status !== 'PENDING') return false;
        if (filterTab === 'today' && r.reservationDate !== todayIso) return false;
        if (
          filterTab === 'upcoming' &&
          !(
            r.reservationDate >= todayIso &&
            ['PENDING', 'CONFIRMED', 'ARRIVED'].includes(r.status)
          )
        ) {
          return false;
        }
        if (
          filterTab === 'closed' &&
          !['COMPLETED', 'REJECTED', 'CANCELLED', 'NO-SHOW'].includes(r.status)
        ) {
          return false;
        }
        if (q) {
          const hay = `${r.referenceNumber} ${r.customerName} ${r.customerPhone} ${
            r.customerEmail || ''
          }`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (filterTab === 'today' || filterTab === 'upcoming') {
          return `${a.reservationDate} ${a.arrivalTime}`.localeCompare(
            `${b.reservationDate} ${b.arrivalTime}`
          );
        }
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      });
  }, [reservations, filterTab, searchQuery, todayIso]);

  const handleSaveAvailabilityConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await savePlatformSettings({
        reservationEnabled: resEnabled,
        reservationOpenTime: openTime || '10:00',
        reservationCloseTime: closeTime || '22:00',
        reservationSlotIntervalMinutes: Math.max(15, Math.min(120, Number(intervalMins) || 30)),
        reservationMaxPartySize: Math.max(1, Math.min(100, Number(maxParty) || 20)),
        reservationSlotCapacity: Math.max(0, Math.min(200, Number(slotCapacity) || 0)),
        blockedReservationDates: blockedDates,
        blockedReservationSlots: blockedSlots,
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const openEditModal = (r: Reservation) => {
    setEditTarget(r);
    setEditDate(r.reservationDate);
    setEditTime(r.arrivalTime);
    setEditPartySize(String(r.partySize));
    setEditStatus(r.status);
    setEditCustomerNotes(r.customerNotes || '');
    setEditStaffNotes(r.staffNotes || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      await updateStaffReservationDetails(editTarget.id, {
        reservationDate: editDate,
        arrivalTime: editTime,
        partySize: Math.max(1, Math.min(100, Math.floor(Number(editPartySize) || 1))),
        status: editStatus,
        customerNotes: editCustomerNotes,
        staffNotes: editStaffNotes,
      });
      setEditTarget(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmReasonAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reasonModal) return;
    await updateStaffReservationDetails(reasonModal.reservation.id, {
      status: reasonModal.nextStatus,
      rejectionReason: actionReason.trim() || undefined,
    });
    setReasonModal(null);
    setActionReason('');
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Overview Metrics */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-[#5E4E4A]">Total Bookings</span>
          <span className="font-headline text-headline-md tabular-nums">{stats.total}</span>
        </article>
        <article className="bg-light-surface-container-lowest rounded-xl border border-[#E6C78F] p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-[#7A4B00]">Pending Review</span>
          <span className="font-headline text-headline-md text-[#7A4B00] tabular-nums">
            {stats.pending}
          </span>
        </article>
        <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-[#175B38]">Confirmed</span>
          <span className="font-headline text-headline-md text-[#175B38] tabular-nums">
            {stats.confirmed}
          </span>
        </article>
        <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-[#5E4E4A]">Today</span>
          <span className="font-headline text-headline-md text-[#38251F] tabular-nums">
            {stats.todayCount}
          </span>
        </article>
        <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-[#5E4E4A]">Upcoming Active</span>
          <span className="font-headline text-headline-md text-[#38251F] tabular-nums">
            {stats.upcoming}
          </span>
        </article>
        <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-[#5E4E4A]">Declined / Cancelled</span>
          <span className="font-headline text-headline-md text-light-error tabular-nums">
            {stats.closedCancelled}
          </span>
        </article>
      </section>

      {/* Availability & Hours Configuration Drawer */}
      <section className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Settings2 className="w-5 h-5 text-[#38251F]" />
            <div>
              <h2 className="font-title text-title-md text-[#171414]">
                Reservation Hours, Party Limits & Blocked Slots
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {resEnabled
                  ? `Active ${openTime} – ${closeTime} · Max ${maxParty} guests · ${
                      Number(slotCapacity) > 0
                        ? `${slotCapacity} bookings per slot`
                        : 'Manual staff confirmation'
                    }`
                  : 'Table reservations are currently paused'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowConfig((s) => !s)}
            className="px-4 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-low font-label text-label-md hover:bg-light-surface-container"
          >
            {showConfig ? 'Hide Availability Settings' : 'Configure Availability'}
          </button>
        </div>

        {showConfig && (
          <form
            onSubmit={handleSaveAvailabilityConfig}
            className="border-t border-light-outline-variant p-5 bg-[#FFF8F5] flex flex-col gap-5"
          >
            <label className="inline-flex items-center gap-2.5 cursor-pointer self-start">
              <input
                type="checkbox"
                checked={resEnabled}
                onChange={(e) => setResEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#38251F]"
              />
              <span className="font-label text-label-md text-[#171414]">
                Accept new online table reservation requests
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Open Time</span>
                <input
                  type="time"
                  value={openTime}
                  onChange={(e) => setOpenTime(e.target.value)}
                  className="rounded-lg border border-light-outline-variant bg-white px-3 py-2 font-mono text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Last Arrival Time</span>
                <input
                  type="time"
                  value={closeTime}
                  onChange={(e) => setCloseTime(e.target.value)}
                  className="rounded-lg border border-light-outline-variant bg-white px-3 py-2 font-mono text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Slot Interval (mins)</span>
                <select
                  value={intervalMins}
                  onChange={(e) => setIntervalMins(e.target.value)}
                  className="rounded-lg border border-light-outline-variant bg-white px-3 py-2 font-body text-body-sm"
                >
                  <option value="15">15 min</option>
                  <option value="30">30 min</option>
                  <option value="45">45 min</option>
                  <option value="60">60 min</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Max Party Size</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={maxParty}
                  onChange={(e) => setMaxParty(e.target.value)}
                  className="rounded-lg border border-light-outline-variant bg-white px-3 py-2 font-mono text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Max Bookings / Slot (0 = manual)</span>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={slotCapacity}
                  onChange={(e) => setSlotCapacity(e.target.value)}
                  className="rounded-lg border border-light-outline-variant bg-white px-3 py-2 font-mono text-body-sm"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-light-outline-variant">
              {/* Block Dates */}
              <div className="flex flex-col gap-2.5">
                <span className="font-label text-label-md text-[#171414]">
                  Blocked Reservation Dates
                </span>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="date"
                    min={todayIso}
                    value={newBlockedDate}
                    onChange={(e) => setNewBlockedDate(e.target.value)}
                    className="min-w-0 flex-1 rounded-lg border border-light-outline-variant bg-white px-3 py-2 font-mono text-body-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newBlockedDate && !blockedDates.includes(newBlockedDate)) {
                        setBlockedDates((prev) => [...prev, newBlockedDate].sort());
                        setNewBlockedDate('');
                      }
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-sm inline-flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Block Date</span>
                  </button>
                </div>
                {blockedDates.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {blockedDates.map((d) => (
                      <span
                        key={d}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white border border-light-outline-variant font-mono text-label-sm"
                      >
                        {d}
                        <button
                          type="button"
                          onClick={() => setBlockedDates((prev) => prev.filter((x) => x !== d))}
                          className="text-light-error hover:text-[#171414]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Block Specific Slots */}
              <div className="flex flex-col gap-2.5">
                <span className="font-label text-label-md text-[#171414]">
                  Blocked Specific Time Slots
                </span>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="date"
                    min={todayIso}
                    value={newSlotDate}
                    onChange={(e) => setNewSlotDate(e.target.value)}
                    className="rounded-lg border border-light-outline-variant bg-white px-3 py-2 font-mono text-body-sm"
                  />
                  <input
                    type="time"
                    value={newSlotTime}
                    onChange={(e) => setNewSlotTime(e.target.value)}
                    className="rounded-lg border border-light-outline-variant bg-white px-3 py-2 font-mono text-body-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newSlotDate && newSlotTime) {
                        const key = `${newSlotDate}|${newSlotTime}`;
                        if (!blockedSlots.includes(key)) {
                          setBlockedSlots((prev) => [...prev, key].sort());
                        }
                      }
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-sm inline-flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Block Slot</span>
                  </button>
                </div>
                {blockedSlots.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {blockedSlots.map((slotKey) => (
                      <span
                        key={slotKey}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white border border-light-outline-variant font-mono text-label-sm"
                      >
                        {slotKey.replace('|', ' · ')}
                        <button
                          type="button"
                          onClick={() =>
                            setBlockedSlots((prev) => prev.filter((x) => x !== slotKey))
                          }
                          className="text-light-error hover:text-[#171414]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingConfig}
                className="px-5 py-2.5 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414] disabled:opacity-50"
              >
                {savingConfig ? 'Saving...' : 'Save Reservation Availability'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Filter Bar & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="w-full sm:w-auto inline-flex flex-wrap rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-1 gap-1">
          {[
            { id: 'pending', label: `Pending (${stats.pending})` },
            { id: 'today', label: `Today (${stats.todayCount})` },
            { id: 'upcoming', label: `Upcoming (${stats.upcoming})` },
            { id: 'all', label: `All (${stats.total})` },
            { id: 'closed', label: 'Closed' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilterTab(item.id as typeof filterTab)}
              className={`px-3 sm:px-3.5 py-2 rounded-lg font-label text-label-md transition-colors ${
                filterTab === item.id
                  ? 'bg-[#38251F] text-[#FFF8F5]'
                  : 'text-light-on-surface-variant hover:text-[#171414]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-auto sm:min-w-[260px] sm:flex-1 sm:max-w-sm">
          <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by ref #, name, or phone..."
            className="w-full rounded-lg border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-4 py-2 font-body text-body-sm focus:border-[#38251F] focus:outline-none"
          />
        </div>
      </div>

      {/* Reservations List */}
      {filteredReservations.length === 0 ? (
        <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-8 sm:p-10 text-center font-body text-body-md text-light-on-surface-variant">
          No reservations match this filter.
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filteredReservations.map((res) => {
            const isPending = res.status === 'PENDING';
            const isConfirmed = res.status === 'CONFIRMED';
            const isArrived = res.status === 'ARRIVED';

            return (
              <article
                key={res.id}
                className={`bg-light-surface-container-lowest rounded-xl p-4 sm:p-5 flex flex-col gap-4 ${
                  isPending
                    ? 'border-2 border-[#E8B8BC] shadow-sm'
                    : 'border border-light-outline-variant'
                }`}
              >
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-light-outline-variant pb-3.5">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-mono-md font-bold text-[#38251F]">
                        {res.referenceNumber}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded font-label text-label-sm ${getStatusClasses(
                          res.status
                        )}`}
                      >
                        {res.status}
                      </span>
                      {res.preOrderItems.length > 0 && (
                        <span className="px-2 py-0.5 rounded bg-[#FDF2EE] border border-[#E8B8BC]/60 font-label text-label-sm text-[#38251F]">
                          Pre-Ordered Food ({res.preOrderItems.length})
                        </span>
                      )}
                    </div>
                    <span className="font-body text-body-sm text-light-on-surface-variant inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Submitted {formatTs(res.createdAt)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-left sm:text-right">
                    <div>
                      <span className="font-label text-label-sm text-[#5E4E4A] block">
                        Arrival Date & Time
                      </span>
                      <span className="font-title text-title-md text-[#171414] inline-flex items-center gap-1.5 tabular-nums">
                        <CalendarDays className="w-4 h-4 text-[#38251F]" />
                        {res.reservationDate} · {res.arrivalTime}
                      </span>
                    </div>
                    <div>
                      <span className="font-label text-label-sm text-[#5E4E4A] block">Guests</span>
                      <span className="font-title text-title-md text-[#38251F] inline-flex items-center gap-1 tabular-nums">
                        <Users className="w-4 h-4" />
                        {res.partySize}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Details Grid: Customer + Advance Food */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Guest Contact & Notes */}
                  <div className="lg:col-span-5 rounded-lg bg-[#FFF8F5] border border-light-outline-variant p-4 flex flex-col gap-2">
                    <span className="font-label text-label-sm text-[#38251F]">
                      Guest Information
                    </span>
                    <div className="flex items-center gap-2 font-title text-title-md text-[#171414]">
                      <User className="w-4 h-4 text-[#38251F] shrink-0" />
                      <span>{res.customerName}</span>
                    </div>
                    <a
                      href={`tel:${res.customerPhone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-2 font-mono text-body-md font-semibold text-[#38251F] hover:underline tabular-nums"
                    >
                      <Phone className="w-4 h-4 shrink-0" />
                      <span>{res.customerPhone}</span>
                    </a>
                    {res.customerEmail && (
                      <div className="inline-flex items-center gap-2 text-body-sm text-light-on-surface-variant break-all">
                        <Mail className="w-4 h-4 text-[#38251F] shrink-0" />
                        <span>{res.customerEmail}</span>
                      </div>
                    )}
                    {res.customerNotes && (
                      <div className="mt-1 pt-2 border-t border-light-outline-variant text-body-sm text-[#171414]">
                        <span className="font-label text-label-sm text-[#5E4E4A] block">
                          Guest Note
                        </span>
                        {res.customerNotes}
                      </div>
                    )}
                    {res.staffNotes && (
                      <div className="mt-1 rounded bg-white border border-light-outline-variant p-2.5 text-body-sm text-[#38251F]">
                        <span className="font-label text-label-sm inline-flex items-center gap-1 text-[#5E4E4A]">
                          <MessageSquare className="w-3.5 h-3.5" />
                          Internal Staff Note:
                        </span>{' '}
                        {res.staffNotes}
                      </div>
                    )}
                    {res.rejectionReason && (
                      <div className="mt-1 rounded bg-light-error-container p-2.5 text-body-sm text-light-on-error-container">
                        <strong>Reason:</strong> {res.rejectionReason}
                      </div>
                    )}
                  </div>

                  {/* Advance Food Selection */}
                  <div className="lg:col-span-7 rounded-lg border border-light-outline-variant p-4 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-light-outline-variant">
                        <span className="font-label text-label-sm text-[#38251F] inline-flex items-center gap-1.5">
                          <UtensilsCrossed className="w-4 h-4" />
                          Pre-Ordered Meals
                        </span>
                        {res.preOrderItems.length > 0 && (
                          <span className="font-mono text-label-md font-bold text-[#38251F] tabular-nums">
                            {formatTZS(res.estimatedFoodTotal)}
                          </span>
                        )}
                      </div>

                      {res.preOrderItems.length === 0 ? (
                        <p className="font-body text-body-sm text-light-on-surface-variant pt-3">
                          Table reservation only — no meals pre-selected in advance.
                        </p>
                      ) : (
                        <div className="flex flex-col gap-2 pt-3">
                          {res.preOrderItems.map((item) => (
                            <div
                              key={item.productId}
                              className="flex items-center justify-between gap-3 text-body-sm"
                            >
                              <span className="text-[#171414]">
                                <strong className="font-mono text-[#38251F]">
                                  {item.quantity}x
                                </strong>{' '}
                                {item.name}{' '}
                                <span className="text-light-on-surface-variant">
                                  ({formatTZS(item.unitPrice)})
                                </span>
                              </span>
                              <span className="font-mono font-medium text-[#171414] tabular-nums shrink-0">
                                {formatTZS(item.lineTotal)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Staff Actions */}
                    <div className="pt-3 border-t border-light-outline-variant flex flex-wrap gap-2">
                      {isPending && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void updateStaffReservationDetails(res.id, { status: 'CONFIRMED' })
                            }
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E7E4E] text-white font-label text-label-sm hover:opacity-90"
                          >
                            <Check className="w-4 h-4" />
                            <span>Confirm Table</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReasonModal({ reservation: res, nextStatus: 'REJECTED' });
                              setActionReason('Fully booked at the requested arrival time');
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-light-error-container text-light-on-error-container font-label text-label-sm"
                          >
                            <X className="w-4 h-4" />
                            <span>Reject</span>
                          </button>
                        </>
                      )}

                      {isConfirmed && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void updateStaffReservationDetails(res.id, { status: 'ARRIVED' })
                            }
                            className="px-4 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-sm hover:bg-[#171414]"
                          >
                            Mark Arrived
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void updateStaffReservationDetails(res.id, { status: 'NO-SHOW' })
                            }
                            className="px-3.5 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-[#7A4B00]"
                          >
                            Mark No-Show
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReasonModal({ reservation: res, nextStatus: 'CANCELLED' });
                              setActionReason('Cancelled at guest request');
                            }}
                            className="px-3.5 py-2 rounded-lg bg-light-error-container text-light-on-error-container font-label text-label-sm"
                          >
                            Cancel
                          </button>
                        </>
                      )}

                      {isArrived && (
                        <button
                          type="button"
                          onClick={() =>
                            void updateStaffReservationDetails(res.id, { status: 'COMPLETED' })
                          }
                          className="px-4 py-2 rounded-lg bg-[#1E7E4E] text-white font-label text-label-sm"
                        >
                          Mark Completed
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openEditModal(res)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-[#171414] hover:bg-light-surface-container"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit / Staff Notes</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Reject / Cancel Reason Modal */}
      {reasonModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setReasonModal(null)}
        >
          <form
            onSubmit={handleConfirmReasonAction}
            className="w-full max-w-md bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-headline text-headline-sm text-[#171414]">
              {reasonModal.nextStatus === 'REJECTED'
                ? 'Decline Reservation Request'
                : 'Cancel Reservation'}
            </h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {reasonModal.reservation.referenceNumber} · {reasonModal.reservation.customerName}
            </p>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">
                Reason shown to customer
              </span>
              <input
                type="text"
                required
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md"
              />
            </label>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setReasonModal(null)}
                className="px-4 py-2 rounded-lg border border-light-outline-variant font-label text-label-md"
              >
                Back
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-light-error text-white font-label text-label-md"
              >
                Confirm {reasonModal.nextStatus}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Reservation & Staff Notes Modal */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={() => setEditTarget(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-5 sm:p-6 flex flex-col gap-4 my-auto max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-headline text-headline-sm text-[#171414]">
                  Edit Reservation · {editTarget.referenceNumber}
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {editTarget.customerName} ({editTarget.customerPhone})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="p-1.5 rounded-lg hover:bg-light-surface-container"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Date</span>
                <input
                  type="date"
                  required
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Arrival Time</span>
                <input
                  type="time"
                  required
                  value={editTime}
                  onChange={(e) => setEditTime(e.target.value)}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Party Size</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={editPartySize}
                  onChange={(e) => setEditPartySize(e.target.value)}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Status</span>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as ReservationStatus)}
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="CONFIRMED">CONFIRMED</option>
                  <option value="ARRIVED">ARRIVED</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="REJECTED">REJECTED</option>
                  <option value="CANCELLED">CANCELLED</option>
                  <option value="NO-SHOW">NO-SHOW</option>
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Guest Notes</span>
              <textarea
                rows={2}
                value={editCustomerNotes}
                onChange={(e) => setEditCustomerNotes(e.target.value)}
                className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 font-body text-body-sm"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">
                Internal Staff Notes (hidden from customers)
              </span>
              <textarea
                rows={3}
                value={editStaffNotes}
                onChange={(e) => setEditStaffNotes(e.target.value)}
                placeholder="e.g. Table 4 courtyard assigned, VIP anniversary setup..."
                className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 font-body text-body-sm"
              />
            </label>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="px-4 py-2 rounded-lg border border-light-outline-variant font-label text-label-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-5 py-2 rounded-lg bg-[#38251F] text-[#FFF8F5] font-label text-label-md hover:bg-[#171414] disabled:opacity-50"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
