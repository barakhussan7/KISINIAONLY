import type {
  PaymentMethodCode,
  Reservation,
  ReservationAvailabilityResponse,
  ReservationStatus,
  ServerHealthStatus,
} from '../types';

export class ApiHttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
  }
}

async function parseApiJson<T>(res: Response, fallbackError: string): Promise<T> {
  const text = await res.text();
  const trimmed = text.trim();
  if (
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<!DOCTYPE') ||
    trimmed.startsWith('<html')
  ) {
    throw new ApiHttpError(`${fallbackError} (server returned HTML HTTP ${res.status})`, res.status);
  }
  try {
    return (trimmed ? JSON.parse(trimmed) : {}) as T;
  } catch {
    throw new ApiHttpError(`${fallbackError} (invalid JSON response HTTP ${res.status})`, res.status);
  }
}

export async function fetchServerHealth(): Promise<ServerHealthStatus> {
  const res = await fetch('/api/health', { cache: 'no-store' });
  if (!res.ok) {
    throw new ApiHttpError('Failed to load backend readiness status', res.status);
  }
  return parseApiJson<ServerHealthStatus>(res, 'Failed to load backend readiness status');
}

export async function checkServerRoleStatus(idToken: string): Promise<{
  uid: string;
  email?: string;
  emailVerified: boolean;
  isAdmin: boolean;
}> {
  const res = await fetch('/api/auth/role-status', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) {
    throw new Error('Failed to verify role status');
  }
  return parseApiJson(res, 'Failed to verify role status');
}

export async function placeOrderViaServer(
  idToken: string,
  payload: {
    restaurantId: string;
    items: Array<{
      productId: string;
      quantity: number;
      selectedAddonIds: string[];
      specialInstructions?: string;
    }>;
    deliveryAddress: string;
    customerDetails: {
      fullName: string;
      phone: string;
      locationInstructions?: string;
    };
    paymentMethod: PaymentMethodCode;
    fulfillmentType?: 'DELIVERY' | 'PICKUP';
    notes?: string;
  }
): Promise<{
  orderId: string;
  orderNumber: string;
  paymentId: string;
  subtotal: number;
  deliveryFee: number;
  commission: number;
  restaurantEarnings: number;
  total: number;
  payment: {
    transactionReference: string;
    paymentStatus: string;
    recordStatus: string;
    mode: 'LIVE' | 'SANDBOX';
    instructions: string;
  };
  orderRecord?: Record<string, unknown>;
  paymentRecord?: Record<string, unknown>;
}> {
  const res = await fetch('/api/orders/place', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson<{ error?: string } & Record<string, unknown>>(
    res,
    'Could not submit order'
  );
  if (!res.ok) {
    throw new Error(json.error || 'Could not submit order');
  }
  return json as never;
}

export async function verifyPaymentViaServer(
  idToken: string,
  payload: {
    paymentId: string;
    orderId: string;
    transactionReference: string;
    outcome: 'VERIFIED' | 'FAILED';
  }
): Promise<{
  paymentId: string;
  orderId: string;
  paymentStatus: 'PAID' | 'FAILED';
  mode: 'LIVE' | 'SANDBOX';
}> {
  const res = await fetch('/api/payments/verify', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson<{ error?: string } & Record<string, unknown>>(
    res,
    'Payment verification failed'
  );
  if (!res.ok) {
    throw new Error(json.error || 'Payment verification failed');
  }
  return json as never;
}

export async function cancelOrderViaServer(
  idToken: string,
  orderId: string
): Promise<{ order: Record<string, unknown> }> {
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  const json = await parseApiJson<{ order?: Record<string, unknown>; error?: string }>(
    res,
    'Could not cancel order'
  );
  if (!res.ok || !json.order) {
    throw new Error(json.error || 'Could not cancel order');
  }
  return { order: json.order };
}

export async function submitReviewViaServer(
  idToken: string,
  orderId: string,
  payload: {
    restaurantId: string;
    rating: number;
    comment: string;
    customerName?: string;
  }
): Promise<{ review: Record<string, unknown> }> {
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/review`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson<{ review?: Record<string, unknown>; error?: string }>(
    res,
    'Could not submit review'
  );
  if (!res.ok || !json.review) {
    throw new Error(json.error || 'Could not submit review');
  }
  return { review: json.review };
}

export async function staffLogin(
  username: string,
  password: string
): Promise<{ token: string; username: string }> {
  const res = await fetch('/api/staff/login', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify({ username, password }),
  });
  const json = await parseApiJson<{ token?: string; username?: string; error?: string }>(
    res,
    'Staff sign-in failed'
  );
  if (!res.ok || !json.token || !json.username) {
    throw new Error(json.error || 'Invalid staff username or password');
  }
  return { token: json.token, username: json.username };
}

export async function fetchStaffSession(): Promise<{
  authenticated: boolean;
  username: string | null;
  token?: string;
}> {
  const res = await fetch('/api/staff/session', {
    method: 'GET',
    cache: 'no-store',
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  if (!res.ok) {
    return { authenticated: false, username: null };
  }
  const json = await parseApiJson<{
    authenticated?: boolean;
    username?: string | null;
    token?: string;
  }>(res, 'Failed to check staff session');
  return {
    authenticated: Boolean(json.authenticated),
    username: json.username ?? null,
    token: json.token,
  };
}

export async function staffLogout(staffToken: string): Promise<void> {
  await fetch('/api/staff/logout', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      ...(staffToken ? { Authorization: `Bearer ${staffToken}` } : {}),
    },
  }).catch(() => {});
}

export async function staffUpdateCredentials(
  staffToken: string,
  payload: {
    currentPassword: string;
    newUsername?: string;
    newPassword?: string;
  }
): Promise<{ token: string; username: string }> {
  const res = await fetch('/api/staff/credentials', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(staffToken ? { Authorization: `Bearer ${staffToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson<{ token?: string; username?: string; error?: string }>(
    res,
    'Failed to update staff credentials'
  );
  if (!res.ok || !json.token || !json.username) {
    throw new Error(json.error || 'Failed to update staff credentials');
  }
  return { token: json.token, username: json.username };
}

export interface PublicKisiniaOverrides {
  seeded: boolean;
  settings: Record<string, unknown> | null;
  categories: Array<Record<string, unknown>>;
  deletedCategoryIds: string[];
  products: Array<Record<string, unknown>>;
  deletedProductIds: string[];
  promotions: Array<Record<string, unknown>>;
  deletedPromotionIds: string[];
  galleryPhotos: Array<Record<string, unknown>>;
  deletedGalleryIds: string[];
  instagramPosts: Array<Record<string, unknown>>;
  deletedInstagramIds: string[];
  reviews?: Array<Record<string, unknown>>;
}

export async function fetchPublicKisiniaOverrides(): Promise<PublicKisiniaOverrides> {
  const res = await fetch('/api/kisinia/public-state', { cache: 'no-store' });
  const json = await parseApiJson<PublicKisiniaOverrides & { error?: string }>(
    res,
    'Failed to load Kisinia store state'
  );
  if (!res.ok) {
    throw new ApiHttpError(json.error || 'Failed to load Kisinia store state', res.status);
  }
  return json;
}

export async function fetchCustomerServerOrders(idToken: string): Promise<{
  orders: Array<Record<string, unknown>>;
  payments: Array<Record<string, unknown>>;
}> {
  const res = await fetch('/api/orders/my-state', {
    cache: 'no-store',
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const json = await parseApiJson<{
    orders?: Array<Record<string, unknown>>;
    payments?: Array<Record<string, unknown>>;
    error?: string;
  }>(res, 'Failed to load customer order updates');
  if (!res.ok) {
    throw new ApiHttpError(json.error || 'Failed to load customer order updates', res.status);
  }
  return {
    orders: Array.isArray(json.orders) ? json.orders : [],
    payments: Array.isArray(json.payments) ? json.payments : [],
  };
}

export async function fetchStaffOrders(staffToken: string): Promise<{
  orders: Array<Record<string, unknown>>;
  payments: Array<Record<string, unknown>>;
}> {
  const res = await fetch('/api/staff/orders', {
    cache: 'no-store',
    credentials: 'include',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      ...(staffToken ? { Authorization: `Bearer ${staffToken}` } : {}),
    },
  });
  const json = await parseApiJson<{
    orders?: Array<Record<string, unknown>>;
    payments?: Array<Record<string, unknown>>;
    error?: string;
  }>(res, 'Failed to load staff orders');
  if (!res.ok) {
    throw new ApiHttpError(json.error || 'Failed to load staff orders', res.status);
  }
  return {
    orders: Array.isArray(json.orders) ? json.orders : [],
    payments: Array.isArray(json.payments) ? json.payments : [],
  };
}

export async function staffMutate<T = Record<string, unknown>>(
  staffToken: string,
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  body?: unknown
): Promise<T> {
  const res = await fetch(url, {
    method,
    cache: 'no-store',
    credentials: 'include',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      ...(staffToken ? { Authorization: `Bearer ${staffToken}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = await parseApiJson<T & { error?: string }>(res, 'Staff action failed');
  if (!res.ok) {
    throw new ApiHttpError(json.error || 'Staff action failed', res.status);
  }
  return json;
}

export async function fetchReservationAvailability(params: {
  date: string;
  localDate?: string;
  localTime?: string;
}): Promise<ReservationAvailabilityResponse> {
  const qs = new URLSearchParams({ date: params.date });
  if (params.localDate) qs.set('localDate', params.localDate);
  if (params.localTime) qs.set('localTime', params.localTime);
  const res = await fetch(`/api/reservations/availability?${qs.toString()}`, { cache: 'no-store' });
  const json = await parseApiJson<ReservationAvailabilityResponse & { error?: string }>(
    res,
    'Failed to load reservation hours and availability'
  );
  if (!res.ok) {
    throw new ApiHttpError(json.error || 'Failed to load reservation hours and availability', res.status);
  }
  return json;
}

export async function createReservationViaServer(
  idToken: string | null,
  payload: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    reservationDate: string;
    arrivalTime: string;
    partySize: number;
    preOrderItems: Array<{ productId: string; quantity: number }>;
    customerNotes?: string;
    localDate?: string;
    localTime?: string;
  }
): Promise<{ reservation: Reservation }> {
  const res = await fetch('/api/reservations', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson<{ reservation?: Reservation; error?: string }>(
    res,
    'Could not submit reservation request'
  );
  if (!res.ok || !json.reservation) {
    throw new Error(json.error || 'Could not submit reservation request');
  }
  return { reservation: json.reservation };
}

export async function lookupReservationViaServer(payload: {
  referenceNumber: string;
  contact: string;
}): Promise<{ reservation: Reservation }> {
  const res = await fetch('/api/reservations/lookup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson<{ reservation?: Reservation; error?: string }>(
    res,
    'Could not find reservation'
  );
  if (!res.ok || !json.reservation) {
    throw new Error(json.error || 'Could not find reservation');
  }
  return { reservation: json.reservation };
}

export async function fetchCustomerServerReservations(idToken: string): Promise<{
  reservations: Reservation[];
}> {
  const res = await fetch('/api/reservations/my-state', {
    cache: 'no-store',
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const json = await parseApiJson<{ reservations?: Reservation[]; error?: string }>(
    res,
    'Failed to load your reservations'
  );
  if (!res.ok) {
    throw new ApiHttpError(json.error || 'Failed to load your reservations', res.status);
  }
  return { reservations: Array.isArray(json.reservations) ? json.reservations : [] };
}

export async function cancelReservationViaServer(
  idToken: string | null,
  reservationId: string,
  payload: {
    reason?: string;
    referenceNumber?: string;
    contact?: string;
  }
): Promise<{ reservation: Reservation }> {
  const res = await fetch(`/api/reservations/${encodeURIComponent(reservationId)}/cancel`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const json = await parseApiJson<{ reservation?: Reservation; error?: string }>(
    res,
    'Could not cancel reservation'
  );
  if (!res.ok || !json.reservation) {
    throw new ApiHttpError(json.error || 'Could not cancel reservation', res.status);
  }
  return { reservation: json.reservation };
}

export async function fetchStaffReservations(staffToken: string): Promise<{
  reservations: Reservation[];
}> {
  const res = await fetch('/api/staff/reservations', {
    cache: 'no-store',
    credentials: 'include',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      ...(staffToken ? { Authorization: `Bearer ${staffToken}` } : {}),
    },
  });
  const json = await parseApiJson<{ reservations?: Reservation[]; error?: string }>(
    res,
    'Failed to load reservations'
  );
  if (!res.ok) {
    throw new ApiHttpError(json.error || 'Failed to load reservations', res.status);
  }
  return { reservations: Array.isArray(json.reservations) ? json.reservations : [] };
}

export async function updateStaffReservation(
  staffToken: string,
  reservationId: string,
  payload: {
    status?: ReservationStatus;
    rejectionReason?: string;
    staffNotes?: string;
    customerNotes?: string;
    reservationDate?: string;
    arrivalTime?: string;
    partySize?: number;
    existingReservation?: Reservation;
  }
): Promise<{ reservation: Reservation }> {
  return staffMutate<{ reservation: Reservation }>(
    staffToken,
    'PATCH',
    `/api/staff/reservations/${encodeURIComponent(reservationId)}`,
    payload
  );
}


