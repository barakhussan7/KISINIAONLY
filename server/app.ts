import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import crypto from 'node:crypto';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  STORAGE_BUCKETS,
  deleteImageObject,
  ensureStorageBuckets,
  getMissingSupabaseVars,
  getSignedImageUrl,
  getSupabaseStorageDiagnostics,
  isSupabaseStorageConfigured,
  uploadImageObject,
  type StorageBucketName,
} from './storage.ts';
import {
  commitFirestoreDeletes,
  commitFirestoreWrites,
  getFirebaseConfig,
  getFirestoreDoc,
} from './firestoreRest.ts';
import {
  getPaymentProvidersStatus,
  initiateModularPayment,
  type PaymentMethodCode,
} from './payments.ts';
import {
  STAFF_TOKEN_TTL_SECONDS,
  deleteCategoryInStore,
  deleteGalleryPhotoInStore,
  deleteInstagramPostInStore,
  deleteProductInStore,
  deletePromotionInStore,
  findReservationByReferenceFromStore,
  getAllReservationsFromStore,
  getCustomerOrdersAndPayments,
  getCustomerReservationsFromStore,
  getOrderFromStore,
  getPaymentFromStore,
  getPublicKisiniaState,
  getReservationFromStore,
  getStaffOrdersAndPayments,
  getStorePersistenceDiagnostics,
  getStoreProductById,
  getStoreRecordSummary,
  markOrderCodPaidInStore,
  recordPlacedOrderInStore,
  revokeStaffToken,
  saveSettingsInStore,
  seedBundleInStore,
  updateOrderStatusInStore,
  updatePaymentInStore,
  updateStaffCredentials,
  upsertCategoryInStore,
  upsertGalleryPhotoInStore,
  upsertInstagramPostInStore,
  upsertProductInStore,
  upsertPromotionInStore,
  upsertReservationInStore,
  upsertReviewInStore,
  verifyStaffLogin,
  verifyStaffToken,
} from './staffStore.ts';
import {
  STAFF_SESSION_COOKIE_NAME,
  buildStaffSessionCookie,
  clearStaffSessionCookie,
  isSafeCookieMutationRequest,
  parseCookies,
} from './vercelHelpers.ts';

const firebaseConfig = getFirebaseConfig();
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const BOOTSTRAP_ADMIN_EMAILS = new Set(
  [
    'barakhussan7@gmail.com',
    'nathy202444@gmail.com',
    ...(process.env.ADMIN_BOOTSTRAP_EMAILS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  ].map((e) => e.toLowerCase())
);

export interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    email?: string;
    emailVerified: boolean;
    idToken: string;
  };
  staffSession?: {
    username: string;
    token: string;
  };
}

function isHttpsRequest(req: Request): boolean {
  const xfProto = req.headers['x-forwarded-proto'];
  const protoStr = Array.isArray(xfProto) ? xfProto[0] : xfProto || '';
  return req.secure || protoStr.toLowerCase().includes('https') || process.env.VERCEL === '1';
}

function checkCookieMutationSafety(req: Request): boolean {
  const xfHost = req.headers['x-forwarded-host'];
  const reqWith = req.headers['x-requested-with'];
  return isSafeCookieMutationRequest({
    method: req.method,
    origin: req.headers.origin,
    host: req.headers.host,
    forwardedHost: Array.isArray(xfHost) ? xfHost[0] : xfHost,
    requestedWith: Array.isArray(reqWith) ? reqWith[0] : reqWith,
  });
}

function extractStaffAuthCandidate(req: Request): {
  token: string;
  fromCookie: boolean;
} | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer) {
      return { token: bearer, fromCookie: false };
    }
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[STAFF_SESSION_COOKIE_NAME];
  if (cookieToken && cookieToken.startsWith('kisinia_staff.')) {
    return { token: cookieToken, fromCookie: true };
  }
  return null;
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token' });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Empty authentication token' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.authUser = {
      uid: decoded.uid,
      email: decoded.email,
      emailVerified: Boolean(decoded.email_verified),
      idToken,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired Firebase ID token' });
  }
}

async function optionalFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.startsWith('kisinia_staff.')) {
    next();
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.authUser = {
      uid: decoded.uid,
      email: decoded.email,
      emailVerified: Boolean(decoded.email_verified),
      idToken,
    };
    next();
  } catch {
    res.status(401).json({
      error: 'Your sign-in session expired. Please sign in again or sign out to book as guest.',
    });
  }
}

async function requireStaffAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const candidate = extractStaffAuthCandidate(req);
    if (!candidate) {
      res.status(401).json({ error: 'Staff sign-in required' });
      return;
    }
    if (candidate.fromCookie && !checkCookieMutationSafety(req)) {
      res.status(403).json({ error: 'Cross-site cookie mutation rejected' });
      return;
    }
    const verified = await verifyStaffToken(candidate.token);
    if (!verified) {
      res.status(401).json({ error: 'Invalid or expired staff session. Please sign in again.' });
      return;
    }
    req.staffSession = { username: verified.username, token: candidate.token };
    next();
  } catch (err) {
    next(err);
  }
}

async function requireFirebaseOrStaffAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      if (!token) {
        res.status(401).json({ error: 'Empty authentication token' });
        return;
      }
      if (token.startsWith('kisinia_staff.')) {
        const verified = await verifyStaffToken(token);
        if (!verified) {
          res.status(401).json({ error: 'Invalid or expired staff session' });
          return;
        }
        req.staffSession = { username: verified.username, token };
        next();
        return;
      }
      await requireFirebaseAuth(req, res, next);
      return;
    }

    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[STAFF_SESSION_COOKIE_NAME];
    if (cookieToken && cookieToken.startsWith('kisinia_staff.')) {
      if (!checkCookieMutationSafety(req)) {
        res.status(403).json({ error: 'Cross-site cookie mutation rejected' });
        return;
      }
      const verified = await verifyStaffToken(cookieToken);
      if (!verified) {
        res.status(401).json({ error: 'Invalid or expired staff session' });
        return;
      }
      req.staffSession = { username: verified.username, token: cookieToken };
      next();
      return;
    }

    res.status(401).json({ error: 'Missing Authorization Bearer token' });
  } catch (err) {
    next(err);
  }
}

async function isCallerAdmin(req: AuthenticatedRequest): Promise<boolean> {
  if (req.staffSession) return true;
  const user = req.authUser;
  if (!user) return false;
  if (user.emailVerified && user.email && BOOTSTRAP_ADMIN_EMAILS.has(user.email.toLowerCase())) {
    return true;
  }
  try {
    const adminDoc = await getFirestoreDoc(`admins/${user.uid}`, user.idToken);
    return adminDoc !== null;
  } catch {
    return false;
  }
}

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const ACTIVE_RESERVATION_STATUSES = new Set(['PENDING', 'CONFIRMED', 'ARRIVED']);
const ALL_RESERVATION_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'REJECTED',
  'CANCELLED',
  'ARRIVED',
  'COMPLETED',
  'NO-SHOW',
] as const;

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function normalizePhoneTail(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 9 ? digits.slice(-9) : digits;
}

function doesReservationMatchContact(
  reservation: Record<string, unknown>,
  contact: string
): boolean {
  const trimmed = contact.trim();
  if (!trimmed) return false;
  const targetEmail = String(reservation.customerEmail || '').trim().toLowerCase();
  if (trimmed.includes('@') && targetEmail) {
    return trimmed.toLowerCase() === targetEmail;
  }
  const inputTail = normalizePhoneTail(trimmed);
  const storedTail = normalizePhoneTail(String(reservation.customerPhone || ''));
  return inputTail.length >= 7 && storedTail.length >= 7 && inputTail === storedTail;
}

function sanitizeReservationForCustomer(res: Record<string, unknown>): Record<string, unknown> {
  const { staffNotes: _hidden, ...publicFields } = res;
  return publicFields;
}

function getEatNowDateTime(): { date: string; time: string } {
  const eat = new Date(Date.now() + 3 * 60 * 60 * 1000);
  return {
    date: eat.toISOString().slice(0, 10),
    time: eat.toISOString().slice(11, 16),
  };
}

async function computeReservationAvailability(params: {
  date: string;
  localDate?: string;
  localTime?: string;
}) {
  const publicState = await getPublicKisiniaState();
  let settings = (publicState.settings || {}) as Record<string, unknown>;
  if (!publicState.settings) {
    const fsSettings = await getFirestoreDoc('settings/platform').catch(() => null);
    if (fsSettings) settings = fsSettings;
  }

  const enabled = settings.reservationEnabled !== false;
  const rawOpen =
    typeof settings.reservationOpenTime === 'string' && TIME_24_REGEX.test(settings.reservationOpenTime)
      ? settings.reservationOpenTime
      : '10:00';
  const rawClose =
    typeof settings.reservationCloseTime === 'string' && TIME_24_REGEX.test(settings.reservationCloseTime)
      ? settings.reservationCloseTime
      : '22:00';
  const openMin =
    timeToMinutes(rawOpen) < timeToMinutes(rawClose) ? timeToMinutes(rawOpen) : timeToMinutes('10:00');
  const closeMin =
    timeToMinutes(rawOpen) < timeToMinutes(rawClose) ? timeToMinutes(rawClose) : timeToMinutes('22:00');
  const openTime = minutesToTime(openMin);
  const closeTime = minutesToTime(closeMin);

  const rawInterval = Number(settings.reservationSlotIntervalMinutes ?? 30);
  const intervalMinutes = Number.isFinite(rawInterval)
    ? Math.min(120, Math.max(15, Math.round(rawInterval)))
    : 30;
  const rawMaxParty = Number(settings.reservationMaxPartySize ?? 20);
  const maxPartySize = Number.isFinite(rawMaxParty)
    ? Math.min(100, Math.max(1, Math.round(rawMaxParty)))
    : 20;
  const rawCap = Number(settings.reservationSlotCapacity ?? 0);
  const slotCapacity = Number.isFinite(rawCap) ? Math.min(200, Math.max(0, Math.round(rawCap))) : 0;

  const blockedDates = Array.isArray(settings.blockedReservationDates)
    ? settings.blockedReservationDates.filter(
        (d): d is string => typeof d === 'string' && ISO_DATE_REGEX.test(d)
      )
    : [];
  const blockedSlots = new Set(
    Array.isArray(settings.blockedReservationSlots)
      ? settings.blockedReservationSlots.filter((s): s is string => typeof s === 'string')
      : []
  );

  const eatNow = getEatNowDateTime();
  const utcYesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const refDate =
    params.localDate && ISO_DATE_REGEX.test(params.localDate) && params.localDate >= utcYesterday
      ? params.localDate
      : eatNow.date;
  const refTime =
    params.localTime && TIME_24_REGEX.test(params.localTime) ? params.localTime : eatNow.time;

  const isDateBlocked = blockedDates.includes(params.date);
  const allReservations = await getAllReservationsFromStore();

  const slots: Array<{
    time: string;
    available: boolean;
    reason?: string;
    activeCount: number;
  }> = [];

  for (let mins = openMin; mins <= closeMin; mins += intervalMinutes) {
    const time = minutesToTime(mins);
    const activeCount = allReservations.filter(
      (r) =>
        r.reservationDate === params.date &&
        r.arrivalTime === time &&
        ACTIVE_RESERVATION_STATUSES.has(String(r.status || ''))
    ).length;

    let available = true;
    let reason: string | undefined;

    if (!enabled) {
      available = false;
      reason = 'Reservations currently paused';
    } else if (isDateBlocked) {
      available = false;
      reason = 'Date closed for reservations';
    } else if (blockedSlots.has(`${params.date}|${time}`)) {
      available = false;
      reason = 'Time slot unavailable';
    } else if (params.date < refDate || (params.date === refDate && time <= refTime)) {
      available = false;
      reason = 'Time has already passed';
    } else if (slotCapacity > 0 && activeCount >= slotCapacity) {
      available = false;
      reason = 'Slot at full capacity';
    }

    slots.push({ time, available, ...(reason ? { reason } : {}), activeCount });
  }

  return {
    enabled,
    date: params.date,
    openTime,
    closeTime,
    intervalMinutes,
    maxPartySize,
    slotCapacity,
    isDateBlocked,
    slots,
  };
}

export async function createApiApp(): Promise<express.Express> {
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  const generalApiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please wait a moment.' },
  });

  const strictMutationLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 35,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Rate limit reached for sensitive operation.' },
  });

  app.use('/api', generalApiLimiter);
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
    next();
  });

  if (isSupabaseStorageConfigured()) {
    ensureStorageBuckets().catch((err) => {
      console.warn('Supabase bucket check deferred:', err instanceof Error ? err.message : err);
    });
  }

  // Health & Environment Readiness (no secrets exposed)
  app.get('/api/health', async (_req, res, next) => {
    try {
      const [persistence, storage, recordSummary] = await Promise.all([
        getStorePersistenceDiagnostics(),
        getSupabaseStorageDiagnostics(),
        getStoreRecordSummary(),
      ]);
      const isDegraded =
        !persistence.supabaseConfigured ||
        !storage.configured ||
        storage.urlMismatch ||
        (persistence.supabaseConfigured && !persistence.supabaseTablesReady) ||
        (storage.configured && !storage.reachable);

      res.json({
        status: isDegraded ? 'degraded' : 'ok',
        api: 'ok',
        firebaseProjectId: firebaseConfig.projectId,
        supabaseStorageConfigured: storage.configured,
        missingSupabaseEnvVars: getMissingSupabaseVars(),
        paymentProviders: getPaymentProvidersStatus(),
        runtime: {
          nodeVersion: process.version,
          vercel: process.env.VERCEL === '1',
          vercelEnv: process.env.VERCEL_ENV || null,
          nodeEnv: process.env.NODE_ENV || 'development',
        },
        database: {
          supabasePostgres: {
            ...persistence,
            ...(recordSummary ? { recordSummary } : {}),
          },
          firestore: {
            configured: true,
            projectId: firebaseConfig.projectId,
            databaseId: firebaseConfig.firestoreDatabaseId,
          },
        },
        storage: {
          supabaseStorageConfigured: storage.configured,
          reachable: storage.reachable,
          bucketsCount: storage.bucketsCount,
          bucketNames: storage.bucketNames,
          supabaseHost: storage.supabaseHost,
          viteSupabaseHost: storage.viteSupabaseHost,
          urlMismatch: storage.urlMismatch,
          missingEnvVars: getMissingSupabaseVars(),
          ...(storage.error ? { error: storage.error } : {}),
        },
        auth: {
          firebaseAuthConfigured: true,
          staffSessionSecretConfigured: persistence.sessionSecretConfigured,
          credentialsPersistence: persistence.persistenceMode,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // Check current user's server-verified admin capability
  app.get('/api/auth/role-status', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
    const admin = await isCallerAdmin(req);
    res.json({
      uid: req.authUser?.uid,
      email: req.authUser?.email,
      emailVerified: req.authUser?.emailVerified,
      isAdmin: admin,
    });
  });

  // --- Kisinia Staff Credential Auth (username/password, changeable inside Staff Portal) ---
  app.post('/api/staff/login', strictMutationLimiter, async (req, res, next) => {
    try {
      const { username, password } = (req.body || {}) as {
        username?: unknown;
        password?: unknown;
      };
      if (typeof username !== 'string' || typeof password !== 'string') {
        res.status(400).json({ error: 'Username and password are required' });
        return;
      }
      const result = await verifyStaffLogin(username, password);
      if (!result) {
        res.status(401).json({ error: 'Invalid staff username or password' });
        return;
      }
      res.setHeader(
        'Set-Cookie',
        buildStaffSessionCookie(result.token, STAFF_TOKEN_TTL_SECONDS, { isHttps: isHttpsRequest(req) })
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/staff/session', async (req: AuthenticatedRequest, res, next) => {
    try {
      const candidate = extractStaffAuthCandidate(req);
      if (candidate && candidate.token.startsWith('kisinia_staff.')) {
        const verified = await verifyStaffToken(candidate.token);
        if (verified) {
          res.json({
            authenticated: true,
            username: verified.username,
            token: candidate.token,
          });
          return;
        }
      }
      res.json({
        authenticated: false,
        username: null,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/staff/logout', async (req: AuthenticatedRequest, res, next) => {
    try {
      const candidate = extractStaffAuthCandidate(req);
      if (candidate?.fromCookie && !checkCookieMutationSafety(req)) {
        res.status(403).json({ error: 'Cross-site cookie mutation rejected' });
        return;
      }
      if (candidate && candidate.token.startsWith('kisinia_staff.')) {
        await revokeStaffToken(candidate.token);
      }
      res.setHeader(
        'Set-Cookie',
        clearStaffSessionCookie({ isHttps: isHttpsRequest(req) })
      );
      res.json({ loggedOut: true });
    } catch (err) {
      next(err);
    }
  });

  app.post(
    '/api/staff/credentials',
    strictMutationLimiter,
    requireStaffAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const { currentPassword, newUsername, newPassword } = (req.body || {}) as {
          currentPassword?: unknown;
          newUsername?: unknown;
          newPassword?: unknown;
        };
        if (typeof currentPassword !== 'string' || !currentPassword) {
          res.status(400).json({ error: 'Current password is required' });
          return;
        }
        const updated = await updateStaffCredentials({
          currentPassword,
          newUsername: typeof newUsername === 'string' ? newUsername : undefined,
          newPassword: typeof newPassword === 'string' ? newPassword : undefined,
        });
        res.setHeader(
          'Set-Cookie',
          buildStaffSessionCookie(updated.token, STAFF_TOKEN_TTL_SECONDS, { isHttps: isHttpsRequest(req) })
        );
        res.json(updated);
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Could not update staff credentials',
        });
      }
    }
  );

  // --- Public Kisinia Store & Customer Order State ---
  app.get('/api/kisinia/public-state', async (_req, res, next) => {
    try {
      res.json(await getPublicKisiniaState());
    } catch (err) {
      next(err);
    }
  });

  app.get(
    '/api/orders/my-state',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        res.json(await getCustomerOrdersAndPayments(req.authUser!.uid));
      } catch (err) {
        next(err);
      }
    }
  );

  // --- Staff Portal Data & Mutation Routes ---
  app.get('/api/staff/orders', requireStaffAuth, async (_req, res, next) => {
    try {
      res.json(await getStaffOrdersAndPayments());
    } catch (err) {
      next(err);
    }
  });

  app.patch(
    '/api/staff/orders/:orderId/status',
    strictMutationLimiter,
    requireStaffAuth,
    async (req, res, next) => {
      try {
        const { orderId } = req.params;
        if (!VALID_ID_REGEX.test(orderId)) {
          res.status(400).json({ error: 'Invalid order ID' });
          return;
        }
        const { orderStatus, rejectionReason, existingOrder } = (req.body || {}) as {
          orderStatus?: unknown;
          rejectionReason?: unknown;
          existingOrder?: Record<string, unknown>;
        };
        const allowedStatuses = [
          'PENDING',
          'ACCEPTED',
          'PREPARING',
          'READY',
          'COMPLETED',
          'REJECTED',
          'CANCELLED',
        ];
        if (typeof orderStatus !== 'string' || !allowedStatuses.includes(orderStatus)) {
          res.status(400).json({ error: 'Invalid order status' });
          return;
        }
        const updated = await updateOrderStatusInStore(
          orderId,
          orderStatus,
          typeof rejectionReason === 'string' ? rejectionReason : undefined,
          existingOrder && typeof existingOrder === 'object' ? existingOrder : undefined
        );
        res.json({ order: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  app.patch(
    '/api/staff/orders/:orderId/cod-paid',
    strictMutationLimiter,
    requireStaffAuth,
    async (req, res, next) => {
      try {
        const { orderId } = req.params;
        if (!VALID_ID_REGEX.test(orderId)) {
          res.status(400).json({ error: 'Invalid order ID' });
          return;
        }
        const { existingOrder } = (req.body || {}) as {
          existingOrder?: Record<string, unknown>;
        };
        const updated = await markOrderCodPaidInStore(
          orderId,
          existingOrder && typeof existingOrder === 'object' ? existingOrder : undefined
        );
        res.json({ order: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  app.put('/api/staff/settings', strictMutationLimiter, requireStaffAuth, async (req, res, next) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Valid settings object required' });
        return;
      }
      const saved = await saveSettingsInStore(body);
      res.json({ settings: saved });
    } catch (err) {
      next(err);
    }
  });

  app.put(
    '/api/staff/categories/:categoryId',
    strictMutationLimiter,
    requireStaffAuth,
    async (req, res, next) => {
      try {
        const { categoryId } = req.params;
        if (!VALID_ID_REGEX.test(categoryId)) {
          res.status(400).json({ error: 'Invalid category ID' });
          return;
        }
        const body = req.body as Record<string, unknown> | undefined;
        if (!body || typeof body !== 'object') {
          res.status(400).json({ error: 'Category data required' });
          return;
        }
        await upsertCategoryInStore(categoryId, body);
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete(
    '/api/staff/categories/:categoryId',
    strictMutationLimiter,
    requireStaffAuth,
    async (req, res, next) => {
      try {
        const { categoryId } = req.params;
        if (!VALID_ID_REGEX.test(categoryId)) {
          res.status(400).json({ error: 'Invalid category ID' });
          return;
        }
        await deleteCategoryInStore(categoryId);
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  app.put(
    '/api/staff/products/:productId',
    strictMutationLimiter,
    requireStaffAuth,
    async (req, res, next) => {
      try {
        const { productId } = req.params;
        if (!VALID_ID_REGEX.test(productId)) {
          res.status(400).json({ error: 'Invalid product ID' });
          return;
        }
        const body = req.body as Record<string, unknown> | undefined;
        if (!body || typeof body !== 'object') {
          res.status(400).json({ error: 'Product data required' });
          return;
        }
        await upsertProductInStore(productId, body);
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete(
    '/api/staff/products/:productId',
    strictMutationLimiter,
    requireStaffAuth,
    async (req, res, next) => {
      try {
        const { productId } = req.params;
        if (!VALID_ID_REGEX.test(productId)) {
          res.status(400).json({ error: 'Invalid product ID' });
          return;
        }
        await deleteProductInStore(productId);
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  app.put(
    '/api/staff/promotions/:promoId',
    strictMutationLimiter,
    requireStaffAuth,
    async (req, res, next) => {
      try {
        const { promoId } = req.params;
        if (!VALID_ID_REGEX.test(promoId)) {
          res.status(400).json({ error: 'Invalid promotion ID' });
          return;
        }
        const body = req.body as Record<string, unknown> | undefined;
        if (!body || typeof body !== 'object') {
          res.status(400).json({ error: 'Promotion data required' });
          return;
        }
        await upsertPromotionInStore(promoId, body);
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete(
    '/api/staff/promotions/:promoId',
    strictMutationLimiter,
    requireStaffAuth,
    async (req, res, next) => {
      try {
        const { promoId } = req.params;
        if (!VALID_ID_REGEX.test(promoId)) {
          res.status(400).json({ error: 'Invalid promotion ID' });
          return;
        }
        await deletePromotionInStore(promoId);
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  app.put(
    '/api/staff/gallery/:photoId',
    strictMutationLimiter,
    requireStaffAuth,
    async (req, res, next) => {
      try {
        const { photoId } = req.params;
        if (!VALID_ID_REGEX.test(photoId)) {
          res.status(400).json({ error: 'Invalid photo ID' });
          return;
        }
        const body = req.body as Record<string, unknown> | undefined;
        if (!body || typeof body !== 'object') {
          res.status(400).json({ error: 'Gallery photo data required' });
          return;
        }
        await upsertGalleryPhotoInStore(photoId, body);
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete(
    '/api/staff/gallery/:photoId',
    strictMutationLimiter,
    requireStaffAuth,
    async (req, res, next) => {
      try {
        const { photoId } = req.params;
        if (!VALID_ID_REGEX.test(photoId)) {
          res.status(400).json({ error: 'Invalid photo ID' });
          return;
        }
        await deleteGalleryPhotoInStore(photoId);
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  app.put(
    '/api/staff/instagram/:postId',
    strictMutationLimiter,
    requireStaffAuth,
    async (req, res, next) => {
      try {
        const { postId } = req.params;
        if (!VALID_ID_REGEX.test(postId)) {
          res.status(400).json({ error: 'Invalid Instagram post ID' });
          return;
        }
        const body = req.body as Record<string, unknown> | undefined;
        if (!body || typeof body !== 'object') {
          res.status(400).json({ error: 'Instagram post data required' });
          return;
        }
        await upsertInstagramPostInStore(postId, body);
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete(
    '/api/staff/instagram/:postId',
    strictMutationLimiter,
    requireStaffAuth,
    async (req, res, next) => {
      try {
        const { postId } = req.params;
        if (!VALID_ID_REGEX.test(postId)) {
          res.status(400).json({ error: 'Invalid Instagram post ID' });
          return;
        }
        await deleteInstagramPostInStore(postId);
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post('/api/staff/seed', strictMutationLimiter, requireStaffAuth, async (req, res, next) => {
    try {
      const body = req.body as {
        settings?: Record<string, unknown>;
        categories?: Array<Record<string, unknown>>;
        products?: Array<Record<string, unknown>>;
        promotions?: Array<Record<string, unknown>>;
        galleryPhotos?: Array<Record<string, unknown>>;
        instagramPosts?: Array<Record<string, unknown>>;
        overwriteExisting?: boolean;
      };
      if (!body || !body.settings || !Array.isArray(body.products) || !Array.isArray(body.categories)) {
        res.status(400).json({ error: 'Valid Kisinia starter bundle is required' });
        return;
      }
      await seedBundleInStore(
        {
          settings: body.settings,
          categories: body.categories,
          products: body.products,
          promotions: Array.isArray(body.promotions) ? body.promotions : [],
          galleryPhotos: Array.isArray(body.galleryPhotos) ? body.galleryPhotos : [],
          instagramPosts: Array.isArray(body.instagramPosts) ? body.instagramPosts : [],
        },
        { overwriteExisting: Boolean(body.overwriteExisting) }
      );
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // --- Supabase Storage Secure Endpoints ---
  app.post(
    '/api/storage/upload',
    strictMutationLimiter,
    requireFirebaseOrStaffAuth,
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      uploadMiddleware.single('file')(req, res, (err: unknown) => {
        if (!err) {
          next();
          return;
        }
        if (err instanceof multer.MulterError) {
          const msg =
            err.code === 'LIMIT_FILE_SIZE'
              ? 'Image exceeds the maximum 8 MB upload size limit.'
              : `Upload error: ${err.message}`;
          res.status(400).json({ error: msg });
          return;
        }
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to process uploaded file',
        });
      });
    },
    async (req: AuthenticatedRequest, res) => {
      try {
        if (!isSupabaseStorageConfigured()) {
          res.status(503).json({
            error: 'Supabase Storage credentials are not configured on the server.',
            missingEnvVars: getMissingSupabaseVars(),
          });
          return;
        }

        const file = req.file;
        if (!file) {
          res.status(400).json({ error: 'No image file uploaded' });
          return;
        }

        const bucket = req.body.bucket as StorageBucketName;
        const restaurantId =
          typeof req.body.restaurantId === 'string' ? req.body.restaurantId.trim() : '';
        const previousPath =
          typeof req.body.previousPath === 'string' ? req.body.previousPath.trim() : undefined;

        if (!Object.values(STORAGE_BUCKETS).includes(bucket)) {
          res.status(400).json({ error: 'Invalid storage bucket' });
          return;
        }

        const callerIsStaff = Boolean(req.staffSession);
        const callerIsAdmin = await isCallerAdmin(req);
        const user = req.authUser;
        let folder = callerIsStaff ? 'kisinia-staff' : user?.uid || 'guest';

        if (
          bucket === STORAGE_BUCKETS.RESTAURANT_LOGOS ||
          bucket === STORAGE_BUCKETS.RESTAURANT_COVERS ||
          bucket === STORAGE_BUCKETS.FOOD_IMAGES
        ) {
          if (!VALID_ID_REGEX.test(restaurantId)) {
            res.status(400).json({ error: 'Valid restaurantId is required for restaurant assets' });
            return;
          }
          if (!callerIsStaff) {
            if (!user) {
              res.status(401).json({ error: 'Authentication required' });
              return;
            }
            const restDoc = await getFirestoreDoc(`restaurants/${restaurantId}`, user.idToken);
            if (!restDoc) {
              res.status(404).json({ error: 'Restaurant not found or inaccessible' });
              return;
            }
            if (restDoc.ownerId !== user.uid && !callerIsAdmin) {
              res.status(403).json({
                error: 'Only the restaurant owner can upload assets for this kitchen',
              });
              return;
            }
          }
          folder = restaurantId;
        } else if (
          bucket === STORAGE_BUCKETS.PROMOTION_IMAGES ||
          bucket === STORAGE_BUCKETS.PLATFORM_ASSETS ||
          bucket === STORAGE_BUCKETS.GALLERY_IMAGES
        ) {
          if (!callerIsAdmin) {
            res.status(403).json({
              error: 'Kisinia staff access required to upload promotional, gallery, or brand assets',
            });
            return;
          }
          folder = bucket === STORAGE_BUCKETS.GALLERY_IMAGES ? 'gallery' : 'platform';
        } else if (bucket === STORAGE_BUCKETS.CUSTOMER_AVATARS) {
          if (!user) {
            res.status(401).json({ error: 'Customer sign-in required to upload avatar' });
            return;
          }
          folder = user.uid;
        }

        const result = await uploadImageObject({
          bucket,
          folder,
          buffer: file.buffer,
          mimeType: file.mimetype,
          previousPath,
        });

        res.json(result);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Upload failed';
        res.status(400).json({ error: message });
      }
    }
  );

  app.post(
    '/api/storage/delete',
    strictMutationLimiter,
    requireFirebaseOrStaffAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        if (!isSupabaseStorageConfigured()) {
          res.status(503).json({ error: 'Supabase Storage is not configured' });
          return;
        }
        const { bucket, path: objectPath, restaurantId } = req.body as {
          bucket?: StorageBucketName;
          path?: string;
          restaurantId?: string;
        };

        if (!bucket || !objectPath || !Object.values(STORAGE_BUCKETS).includes(bucket)) {
          res.status(400).json({ error: 'bucket and path are required' });
          return;
        }

        const callerIsStaff = Boolean(req.staffSession);
        const callerIsAdmin = await isCallerAdmin(req);
        const user = req.authUser;

        if (bucket === STORAGE_BUCKETS.CUSTOMER_AVATARS) {
          if (!callerIsAdmin && (!user || !objectPath.startsWith(`${user.uid}/`))) {
            res.status(403).json({ error: 'Cannot delete another user avatar' });
            return;
          }
        } else if (
          bucket === STORAGE_BUCKETS.PROMOTION_IMAGES ||
          bucket === STORAGE_BUCKETS.PLATFORM_ASSETS ||
          bucket === STORAGE_BUCKETS.GALLERY_IMAGES
        ) {
          if (!callerIsAdmin) {
            res.status(403).json({ error: 'Kisinia staff privileges required' });
            return;
          }
        } else {
          if (!restaurantId || !VALID_ID_REGEX.test(restaurantId)) {
            res.status(400).json({ error: 'restaurantId is required' });
            return;
          }
          if (!callerIsStaff) {
            if (!user) {
              res.status(401).json({ error: 'Authentication required' });
              return;
            }
            const restDoc = await getFirestoreDoc(`restaurants/${restaurantId}`, user.idToken);
            if (!restDoc || (restDoc.ownerId !== user.uid && !callerIsAdmin)) {
              res.status(403).json({
                error: 'Not authorized to delete assets for this restaurant',
              });
              return;
            }
            if (!objectPath.startsWith(`${restaurantId}/`) && !callerIsAdmin) {
              res.status(403).json({ error: 'Object does not belong to specified restaurant' });
              return;
            }
          }
        }

        await deleteImageObject(bucket, objectPath);
        res.json({ deleted: true });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Delete failed' });
      }
    }
  );

  app.post(
    '/api/storage/signed-url',
    requireFirebaseOrStaffAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        if (!isSupabaseStorageConfigured()) {
          res.status(503).json({ error: 'Supabase Storage is not configured' });
          return;
        }
        const { bucket, path: objectPath } = req.body as {
          bucket?: StorageBucketName;
          path?: string;
        };
        if (!bucket || !objectPath || !Object.values(STORAGE_BUCKETS).includes(bucket)) {
          res.status(400).json({ error: 'Valid bucket and path required' });
          return;
        }
        const user = req.authUser;
        const callerIsAdmin = await isCallerAdmin(req);
        if (
          bucket === STORAGE_BUCKETS.CUSTOMER_AVATARS &&
          !callerIsAdmin &&
          (!user || !objectPath.startsWith(`${user.uid}/`))
        ) {
          res.status(403).json({ error: 'Forbidden' });
          return;
        }
        const signedUrl = await getSignedImageUrl(bucket, objectPath, 3600);
        res.json({ signedUrl });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Could not sign URL' });
      }
    }
  );

  // --- Authoritative Server-Side Order Placement & Financial Calculation ---
  app.post(
    '/api/orders/place',
    strictMutationLimiter,
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const user = req.authUser!;
        const body = req.body as {
          restaurantId?: string;
          items?: Array<{
            productId?: string;
            quantity?: number;
            selectedAddonIds?: string[];
            specialInstructions?: string;
          }>;
          deliveryAddress?: string;
          customerDetails?: {
            fullName?: string;
            phone?: string;
            locationInstructions?: string;
          };
          paymentMethod?: PaymentMethodCode;
          fulfillmentType?: 'DELIVERY' | 'PICKUP';
          notes?: string;
        };

        if (!body.restaurantId || !VALID_ID_REGEX.test(body.restaurantId)) {
          res.status(400).json({ error: 'Valid restaurantId is required' });
          return;
        }
        if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 30) {
          res.status(400).json({ error: 'Order must contain between 1 and 30 items' });
          return;
        }
        const isPickup = body.fulfillmentType === 'PICKUP';
        const deliveryAddress = isPickup
          ? 'Pickup at Kisinia Restaurant'
          : String(body.deliveryAddress || '').trim();
        if (deliveryAddress.length < 3 || deliveryAddress.length > 300) {
          res.status(400).json({ error: 'Valid delivery address is required' });
          return;
        }
        const validMethods: PaymentMethodCode[] = [
          'CASH_ON_DELIVERY',
          'M_PESA',
          'AIRTEL_MONEY',
          'MIXX_BY_YAS',
          'CARD',
        ];
        if (!body.paymentMethod || !validMethods.includes(body.paymentMethod)) {
          res.status(400).json({ error: 'Unsupported payment method' });
          return;
        }

        // 1. Fetch authoritative restaurant & settings from Firestore + staff store overrides
        const firestoreRestaurant = await getFirestoreDoc(
          `restaurants/${body.restaurantId}`,
          user.idToken
        ).catch(() => null);
        const publicOverrides = await getPublicKisiniaState();
        const serverSettings = publicOverrides.settings || {};

        const restaurant =
          firestoreRestaurant ||
          (body.restaurantId === 'kisinia-restaurant'
            ? {
                id: 'kisinia-restaurant',
                ownerId: 'kisinia-staff',
                name: String(serverSettings.platformName || 'Kisinia Restaurant'),
                approvalStatus: 'APPROVED',
                isOpen: serverSettings.isOpen !== false,
                commissionRate: 0,
                deliveryFee: Number(serverSettings.deliveryFee ?? 3500),
                minimumOrder: Number(serverSettings.minimumOrder ?? 10000),
                prepMinutes: Number(serverSettings.prepMinutes ?? 25),
              }
            : null);
        if (!restaurant) {
          res.status(404).json({ error: 'Restaurant not found' });
          return;
        }
        if (restaurant.approvalStatus !== 'APPROVED') {
          res.status(400).json({ error: 'This restaurant is not currently accepting orders' });
          return;
        }
        if (
          serverSettings.isOpen === false ||
          (serverSettings.isOpen === undefined && restaurant.isOpen === false)
        ) {
          res.status(400).json({ error: `${restaurant.name} is currently closed` });
          return;
        }

        // 2. Fetch authoritative platform settings fallback
        const platformSettings = await getFirestoreDoc('settings/platform', user.idToken).catch(
          () => null
        );
        const commissionRate = Number(
          restaurant.commissionRate ??
            serverSettings.defaultCommission ??
            platformSettings?.defaultCommission ??
            0
        );
        const deliveryFee = isPickup
          ? 0
          : Number(
              serverSettings.deliveryFee ?? platformSettings?.deliveryFee ?? restaurant.deliveryFee ?? 0
            );
        const minimumOrder = Number(
          serverSettings.minimumOrder ?? platformSettings?.minimumOrder ?? restaurant.minimumOrder ?? 0
        );

        // 3. Validate each product, availability, and calculate trusted TZS totals
        let subtotal = 0;
        const verifiedItems: Array<Record<string, unknown>> = [];

        for (const reqItem of body.items) {
          if (!reqItem.productId || !VALID_ID_REGEX.test(reqItem.productId)) {
            res.status(400).json({ error: 'Invalid product ID in order' });
            return;
          }
          const qty = Math.floor(Number(reqItem.quantity || 0));
          if (!Number.isFinite(qty) || qty < 1 || qty > 50) {
            res.status(400).json({ error: 'Item quantity must be between 1 and 50' });
            return;
          }

          const storeProduct = await getStoreProductById(reqItem.productId);
          const firestoreProduct = await getFirestoreDoc(
            `products/${reqItem.productId}`,
            user.idToken
          ).catch(() => null);
          const product = storeProduct || firestoreProduct;
          if (!product) {
            res.status(404).json({ error: `Dish ${reqItem.productId} not found` });
            return;
          }
          if (product.restaurantId !== body.restaurantId) {
            res.status(400).json({ error: 'All items in one order must belong to the same restaurant' });
            return;
          }
          if (product.available === false) {
            res.status(400).json({ error: `${product.name} is currently unavailable` });
            return;
          }

          const dbAddons = Array.isArray(product.addOns)
            ? (product.addOns as Array<{ id: string; name: string; price: number }>)
            : [];
          const requestedAddonSet = new Set(
            Array.isArray(reqItem.selectedAddonIds) ? reqItem.selectedAddonIds : []
          );
          const matchedAddons = dbAddons.filter((a) => requestedAddonSet.has(a.id));
          const addonsUnitTotal = matchedAddons.reduce((sum, a) => sum + Number(a.price || 0), 0);
          const unitPrice = Number(product.price) + addonsUnitTotal;
          const lineTotal = unitPrice * qty;
          subtotal += lineTotal;

          verifiedItems.push({
            productId: product.id,
            name: String(product.name),
            quantity: qty,
            basePrice: Number(product.price),
            unitPrice,
            lineTotal,
            addons: matchedAddons.map((a) => a.name),
            specialInstructions: String(reqItem.specialInstructions || '').slice(0, 200),
          });
        }

        if (subtotal < minimumOrder) {
          res.status(400).json({
            error: `Minimum order for ${restaurant.name} is TZS ${minimumOrder.toLocaleString()}`,
          });
          return;
        }

        const commission = Math.round((subtotal * commissionRate) / 100);
        const restaurantEarnings = Math.max(0, subtotal - commission);
        const total = subtotal + deliveryFee;

        const orderId = `ord-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
        const paymentId = `pay-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
        const orderNumber = `#KS-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

        const prepMins = Number(
          serverSettings.prepMinutes ?? platformSettings?.prepMinutes ?? restaurant.prepMinutes ?? 25
        );
        const estDate = new Date(Date.now() + prepMins * 60000);
        const estimatedReadyTime = `${String(estDate.getHours()).padStart(2, '0')}:${String(
          estDate.getMinutes()
        ).padStart(2, '0')}`;

        const providerMeta = getPaymentProvidersStatus().find((p) => p.method === body.paymentMethod);
        if (body.paymentMethod !== 'CASH_ON_DELIVERY' && providerMeta?.mode !== 'LIVE') {
          res.status(400).json({
            error: `${providerMeta?.label || body.paymentMethod} is coming soon. Please select Cash on Delivery for now.`,
          });
          return;
        }

        const paymentInit = await initiateModularPayment({
          method: body.paymentMethod,
          amount: total,
          phone: body.customerDetails?.phone,
          orderNumber,
        });

        const cleanFullName = String(body.customerDetails?.fullName || '').trim().slice(0, 120);
        const cleanPhone = String(body.customerDetails?.phone || '').trim().slice(0, 32);
        const phoneDigits = cleanPhone.replace(/\D/g, '');
        if (!cleanFullName || phoneDigits.length < 7) {
          res.status(400).json({ error: 'Customer name and a valid phone number are required' });
          return;
        }

        const customerDetails: {
          fullName: string;
          phone: string;
          locationInstructions: string;
          email?: string;
        } = {
          fullName: cleanFullName,
          phone: cleanPhone,
          locationInstructions: String(body.customerDetails?.locationInstructions || '').trim().slice(0, 200),
          ...(user.email ? { email: String(user.email).trim().slice(0, 180) } : {}),
        };

        const orderPayload = {
          id: orderId,
          orderNumber,
          customerId: user.uid,
          restaurantId: body.restaurantId,
          restaurantOwnerId: String(restaurant.ownerId),
          restaurantName: String(restaurant.name),
          items: verifiedItems,
          subtotal,
          deliveryFee,
          commission,
          restaurantEarnings,
          total,
          customerDetails,
          deliveryAddress,
          paymentMethod: body.paymentMethod,
          paymentStatus: paymentInit.paymentStatus,
          orderStatus: 'PENDING',
          notes: String(body.notes || '').slice(0, 600),
          estimatedReadyTime,
        };

        const paymentPayload = {
          id: paymentId,
          orderId,
          customerId: user.uid,
          restaurantId: body.restaurantId,
          restaurantOwnerId: String(restaurant.ownerId),
          amount: total,
          method: body.paymentMethod,
          transactionReference: paymentInit.transactionReference,
          status: paymentInit.recordStatus,
          mode: paymentInit.mode,
        };

        // 4. Persist to server store for immediate Staff Portal visibility and commit to Firestore when provisioned
        const nowIso = new Date().toISOString();
        const savedOrder = { ...orderPayload, createdAt: nowIso, updatedAt: nowIso };
        const savedPayment = { ...paymentPayload, createdAt: nowIso, updatedAt: nowIso };
        await recordPlacedOrderInStore(savedOrder, savedPayment);

        if (firestoreRestaurant) {
          await commitFirestoreWrites(
            [
              {
                docPath: `orders/${orderId}`,
                existsPrecondition: false,
                serverTimestampFields: ['createdAt', 'updatedAt'],
                data: orderPayload,
              },
              {
                docPath: `payments/${paymentId}`,
                existsPrecondition: false,
                serverTimestampFields: ['createdAt', 'updatedAt'],
                data: paymentPayload,
              },
            ],
            user.idToken
          ).catch(() => {});
        }

        // Clear persistent Firestore cart
        await commitFirestoreDeletes([`carts/${user.uid}`], user.idToken).catch(() => {});

        res.json({
          orderId,
          orderNumber,
          paymentId,
          subtotal,
          deliveryFee,
          commission,
          restaurantEarnings,
          total,
          payment: paymentInit,
          orderRecord: savedOrder,
          paymentRecord: savedPayment,
        });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Order creation failed' });
      }
    }
  );

  // Explicit Payment Verification Endpoint (never auto-marks online payments without confirmation)
  app.post(
    '/api/payments/verify',
    strictMutationLimiter,
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const user = req.authUser!;
        const { paymentId, orderId, transactionReference, outcome } = req.body as {
          paymentId?: string;
          orderId?: string;
          transactionReference?: string;
          outcome?: 'VERIFIED' | 'FAILED';
        };

        if (!paymentId || !VALID_ID_REGEX.test(paymentId) || !orderId || !VALID_ID_REGEX.test(orderId)) {
          res.status(400).json({ error: 'Valid paymentId and orderId are required' });
          return;
        }
        if (!transactionReference || transactionReference.trim().length < 6) {
          res.status(400).json({
            error: 'Provider transaction reference (min 6 chars) is required',
          });
          return;
        }

        const firestorePayment = await getFirestoreDoc(`payments/${paymentId}`, user.idToken).catch(
          () => null
        );
        const firestoreOrder = await getFirestoreDoc(`orders/${orderId}`, user.idToken).catch(
          () => null
        );
        const paymentDoc = firestorePayment || (await getPaymentFromStore(paymentId));
        const orderDoc = firestoreOrder || (await getOrderFromStore(orderId));
        if (!paymentDoc || !orderDoc) {
          res.status(404).json({ error: 'Payment or order record not found' });
          return;
        }
        if (paymentDoc.customerId !== user.uid && !(await isCallerAdmin(req))) {
          res.status(403).json({ error: 'Not authorized to verify this payment' });
          return;
        }
        if (paymentDoc.mode === 'LIVE' && outcome === 'VERIFIED') {
          res.status(501).json({
            error: 'Live provider verification webhook must confirm live transactions.',
          });
          return;
        }

        const verified = outcome !== 'FAILED';
        const refClean = transactionReference.trim().slice(0, 120);
        await updatePaymentInStore(
          paymentId,
          orderId,
          verified ? 'VERIFIED' : 'FAILED',
          verified ? 'PAID' : 'FAILED',
          refClean
        );

        if (firestorePayment && firestoreOrder) {
          await commitFirestoreWrites(
            [
              {
                docPath: `payments/${paymentId}`,
                updateMaskFields: ['status', 'transactionReference', 'updatedAt'],
                serverTimestampFields: ['updatedAt'],
                data: {
                  status: verified ? 'VERIFIED' : 'FAILED',
                  transactionReference: refClean,
                },
              },
              {
                docPath: `orders/${orderId}`,
                updateMaskFields: ['paymentStatus', 'updatedAt'],
                serverTimestampFields: ['updatedAt'],
                data: {
                  paymentStatus: verified ? 'PAID' : 'FAILED',
                },
              },
            ],
            user.idToken
          ).catch(() => {});
        }

        res.json({
          paymentId,
          orderId,
          paymentStatus: verified ? 'PAID' : 'FAILED',
          mode: paymentDoc.mode,
        });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Verification failed' });
      }
    }
  );

  // Authenticated Customer Order Cancellation (only PENDING orders owned by the caller)
  app.post(
    '/api/orders/:orderId/cancel',
    strictMutationLimiter,
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const user = req.authUser!;
        const { orderId } = req.params;
        if (!VALID_ID_REGEX.test(orderId)) {
          res.status(400).json({ error: 'Invalid order ID' });
          return;
        }

        const firestoreOrder = await getFirestoreDoc(`orders/${orderId}`, user.idToken).catch(
          () => null
        );
        const storeOrder = await getOrderFromStore(orderId);
        const orderDoc = storeOrder || firestoreOrder;

        if (!orderDoc) {
          res.status(404).json({ error: 'Order not found' });
          return;
        }
        if (orderDoc.customerId !== user.uid) {
          res.status(403).json({ error: 'You can only cancel your own orders' });
          return;
        }
        if (orderDoc.orderStatus !== 'PENDING') {
          res.status(400).json({ error: 'Only pending orders can be cancelled' });
          return;
        }

        const updated = await updateOrderStatusInStore(orderId, 'CANCELLED', undefined, orderDoc);

        if (firestoreOrder) {
          await commitFirestoreWrites(
            [
              {
                docPath: `orders/${orderId}`,
                updateMaskFields: ['orderStatus', 'updatedAt'],
                serverTimestampFields: ['updatedAt'],
                data: {
                  orderStatus: 'CANCELLED',
                },
              },
            ],
            user.idToken
          ).catch(() => {});
        }

        res.json({ order: updated });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Could not cancel order' });
      }
    }
  );

  // Authenticated Customer Order Review (only COMPLETED orders owned by the caller)
  app.post(
    '/api/orders/:orderId/review',
    strictMutationLimiter,
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const user = req.authUser!;
        const { orderId } = req.params;
        if (!VALID_ID_REGEX.test(orderId)) {
          res.status(400).json({ error: 'Invalid order ID' });
          return;
        }

        const { rating, comment, restaurantId, customerName } = (req.body || {}) as {
          rating?: unknown;
          comment?: unknown;
          restaurantId?: unknown;
          customerName?: unknown;
        };

        const numericRating = Number(rating);
        if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
          res.status(400).json({ error: 'Rating must be between 1 and 5' });
          return;
        }
        const cleanComment = typeof comment === 'string' ? comment.trim().slice(0, 800) : '';
        if (!cleanComment) {
          res.status(400).json({ error: 'Review comment is required' });
          return;
        }

        const firestoreOrder = await getFirestoreDoc(`orders/${orderId}`, user.idToken).catch(
          () => null
        );
        const storeOrder = await getOrderFromStore(orderId);
        const orderDoc = storeOrder || firestoreOrder;

        if (!orderDoc) {
          res.status(404).json({ error: 'Order not found' });
          return;
        }
        if (orderDoc.customerId !== user.uid) {
          res.status(403).json({ error: 'You can only review your own orders' });
          return;
        }
        if (orderDoc.orderStatus !== 'COMPLETED') {
          res.status(400).json({ error: 'Only completed orders can be reviewed' });
          return;
        }

        const reviewId = `rev-${orderId}`;
        const resolvedName =
          (typeof customerName === 'string' && customerName.trim().slice(0, 120)) ||
          (orderDoc.customerDetails as { fullName?: string } | undefined)?.fullName ||
          'Kisinia Guest';
        const resolvedRestaurantId =
          (typeof restaurantId === 'string' && VALID_ID_REGEX.test(restaurantId) && restaurantId) ||
          String(orderDoc.restaurantId || 'kisinia-restaurant');

        const reviewPayload = {
          id: reviewId,
          customerId: user.uid,
          customerName: resolvedName,
          restaurantId: resolvedRestaurantId,
          orderId,
          rating: Math.round(numericRating),
          comment: cleanComment,
        };

        const saved = await upsertReviewInStore(reviewId, reviewPayload);

        if (firestoreOrder) {
          await commitFirestoreWrites(
            [
              {
                docPath: `reviews/${reviewId}`,
                existsPrecondition: false,
                serverTimestampFields: ['createdAt'],
                data: reviewPayload,
              },
            ],
            user.idToken
          ).catch(() => {});
        }

        res.json({ review: saved });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Could not submit review' });
      }
    }
  );

  // --- Kisinia Table Reservations & Advance Food Pre-Ordering ---
  app.get('/api/reservations/availability', async (req, res) => {
    try {
      const eatNow = getEatNowDateTime();
      const rawDate = typeof req.query.date === 'string' ? req.query.date.trim() : eatNow.date;
      if (!ISO_DATE_REGEX.test(rawDate)) {
        res.status(400).json({ error: 'Valid YYYY-MM-DD date is required' });
        return;
      }
      const localDate = typeof req.query.localDate === 'string' ? req.query.localDate.trim() : undefined;
      const localTime = typeof req.query.localTime === 'string' ? req.query.localTime.trim() : undefined;
      const availability = await computeReservationAvailability({
        date: rawDate,
        localDate,
        localTime,
      });
      res.json(availability);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to load reservation availability',
      });
    }
  });

  app.post(
    '/api/reservations',
    strictMutationLimiter,
    optionalFirebaseAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const body = (req.body || {}) as {
          customerName?: unknown;
          customerPhone?: unknown;
          customerEmail?: unknown;
          reservationDate?: unknown;
          arrivalTime?: unknown;
          partySize?: unknown;
          preOrderItems?: Array<{ productId?: unknown; quantity?: unknown }>;
          customerNotes?: unknown;
          localDate?: unknown;
          localTime?: unknown;
        };

        const customerName = String(body.customerName || '').trim().slice(0, 120);
        const customerPhone = String(body.customerPhone || '').trim().slice(0, 32);
        const customerEmail = String(body.customerEmail || '').trim().slice(0, 180);
        const reservationDate = String(body.reservationDate || '').trim();
        const arrivalTime = String(body.arrivalTime || '').trim();
        const partySize = Math.floor(Number(body.partySize || 0));
        const customerNotes = String(body.customerNotes || '').trim().slice(0, 800);

        if (customerName.length < 2) {
          res.status(400).json({ error: 'Please enter your full name.' });
          return;
        }
        const phoneDigits = customerPhone.replace(/\D/g, '');
        if (phoneDigits.length < 7) {
          res.status(400).json({ error: 'Please enter a valid phone number.' });
          return;
        }
        if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
          res.status(400).json({ error: 'Please enter a valid email address or leave it blank.' });
          return;
        }
        if (!ISO_DATE_REGEX.test(reservationDate)) {
          res.status(400).json({ error: 'Please select a valid reservation date.' });
          return;
        }
        if (!TIME_24_REGEX.test(arrivalTime)) {
          res.status(400).json({ error: 'Please select a valid arrival time.' });
          return;
        }

        const availability = await computeReservationAvailability({
          date: reservationDate,
          localDate: typeof body.localDate === 'string' ? body.localDate.trim() : undefined,
          localTime: typeof body.localTime === 'string' ? body.localTime.trim() : undefined,
        });

        if (!availability.enabled) {
          res.status(400).json({ error: 'Table reservations are currently paused by the restaurant.' });
          return;
        }
        if (!Number.isFinite(partySize) || partySize < 1 || partySize > availability.maxPartySize) {
          res.status(400).json({
            error: `Party size must be between 1 and ${availability.maxPartySize} guests.`,
          });
          return;
        }
        if (availability.isDateBlocked) {
          res.status(400).json({ error: 'Reservations are unavailable on the selected date.' });
          return;
        }
        const matchingSlot = availability.slots.find((s) => s.time === arrivalTime);
        if (!matchingSlot || !matchingSlot.available) {
          res.status(400).json({
            error:
              matchingSlot?.reason ||
              'Selected arrival time is outside reservation hours or unavailable.',
          });
          return;
        }

        // Duplicate booking guard (same phone + date + time while active)
        const phoneTail = normalizePhoneTail(customerPhone);
        const existingReservations = await getAllReservationsFromStore();
        const duplicate = existingReservations.find(
          (r) =>
            r.reservationDate === reservationDate &&
            r.arrivalTime === arrivalTime &&
            ACTIVE_RESERVATION_STATUSES.has(String(r.status || '')) &&
            normalizePhoneTail(String(r.customerPhone || '')) === phoneTail
        );
        if (duplicate) {
          res.status(409).json({
            error: `You already have an active reservation (${String(duplicate.referenceNumber || '')}) for ${reservationDate} at ${arrivalTime}.`,
          });
          return;
        }

        // Resolve optional advance meal selections against live Kisinia menu
        const rawItems = Array.isArray(body.preOrderItems) ? body.preOrderItems : [];
        if (rawItems.length > 30) {
          res.status(400).json({ error: 'You can pre-order up to 30 menu items per reservation.' });
          return;
        }

        const mergedQtyByProduct = new Map<string, number>();
        for (const item of rawItems) {
          const productId = typeof item?.productId === 'string' ? item.productId.trim() : '';
          if (!VALID_ID_REGEX.test(productId)) {
            res.status(400).json({ error: 'Invalid dish selected in advance meal order.' });
            return;
          }
          const qty = Math.floor(Number(item?.quantity || 0));
          if (!Number.isFinite(qty) || qty < 1 || qty > 50) {
            res.status(400).json({
              error: 'Each selected meal quantity must be between 1 and 50.',
            });
            return;
          }
          const nextQty = Math.min(50, (mergedQtyByProduct.get(productId) || 0) + qty);
          mergedQtyByProduct.set(productId, nextQty);
        }

        const preOrderItems: Array<Record<string, unknown>> = [];
        let estimatedFoodTotal = 0;

        for (const [productId, quantity] of mergedQtyByProduct.entries()) {
          const storeProduct = await getStoreProductById(productId);
          const firestoreProduct = await getFirestoreDoc(
            `products/${productId}`,
            req.authUser?.idToken
          ).catch(() => null);
          const product = storeProduct || firestoreProduct;
          if (!product) {
            res.status(404).json({ error: `Selected dish (${productId}) was not found on the menu.` });
            return;
          }
          if (product.available === false) {
            res.status(400).json({ error: `${String(product.name)} is currently unavailable.` });
            return;
          }
          const unitPrice = Number(product.price || 0);
          const lineTotal = unitPrice * quantity;
          estimatedFoodTotal += lineTotal;
          const img = typeof product.image === 'string' ? product.image.slice(0, 1000) : '';
          preOrderItems.push({
            productId: String(product.id || productId),
            name: String(product.name),
            quantity,
            unitPrice,
            lineTotal,
            ...(img && !img.startsWith('data:') ? { image: img } : {}),
          });
        }

        const id = `res-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
        const referenceNumber = `KSR-${new Date().getFullYear()}-${crypto
          .randomBytes(2)
          .toString('hex')
          .toUpperCase()}`;
        const customerId = req.authUser?.uid || `guest-${crypto.randomBytes(6).toString('hex')}`;
        const nowIso = new Date().toISOString();

        const notifications = [
          {
            id: `notif-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            type: 'SUBMITTED',
            title: 'Reservation Request Received',
            message:
              'Your table request has been submitted and is pending review by Kisinia staff.',
            createdAt: nowIso,
          },
        ];

        const reservationPayload: Record<string, unknown> = {
          id,
          referenceNumber,
          restaurantId: 'kisinia-restaurant',
          customerId,
          customerName,
          customerPhone,
          ...(customerEmail ? { customerEmail } : {}),
          reservationDate,
          arrivalTime,
          partySize,
          preOrderItems,
          estimatedFoodTotal,
          ...(customerNotes ? { customerNotes } : {}),
          status: 'PENDING',
          notifications,
        };

        const saved = await upsertReservationInStore(id, {
          ...reservationPayload,
          createdAt: nowIso,
          updatedAt: nowIso,
        });

        if (req.authUser) {
          await commitFirestoreWrites(
            [
              {
                docPath: `reservations/${id}`,
                existsPrecondition: false,
                serverTimestampFields: ['createdAt', 'updatedAt'],
                data: reservationPayload,
              },
            ],
            req.authUser.idToken
          ).catch(() => {});
        }

        res.status(201).json({ reservation: sanitizeReservationForCustomer(saved) });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Could not submit reservation request',
        });
      }
    }
  );

  app.post('/api/reservations/lookup', strictMutationLimiter, async (req, res, next) => {
    try {
      const { referenceNumber, contact } = (req.body || {}) as {
        referenceNumber?: unknown;
        contact?: unknown;
      };
      const refStr = typeof referenceNumber === 'string' ? referenceNumber.trim() : '';
      const contactStr = typeof contact === 'string' ? contact.trim() : '';
      if (!refStr || !contactStr) {
        res.status(400).json({
          error: 'Please enter both your reservation reference number and phone number or email.',
        });
        return;
      }
      const found = await findReservationByReferenceFromStore(refStr);
      if (!found || !doesReservationMatchContact(found, contactStr)) {
        res.status(404).json({
          error: 'No reservation matched that reference number and phone/email.',
        });
        return;
      }
      res.json({ reservation: sanitizeReservationForCustomer(found) });
    } catch (err) {
      next(err);
    }
  });

  app.get(
    '/api/reservations/my-state',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const reservations = (await getCustomerReservationsFromStore(req.authUser!.uid)).map(
          sanitizeReservationForCustomer
        );
        res.json({ reservations });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/reservations/:reservationId/cancel',
    strictMutationLimiter,
    optionalFirebaseAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const { reservationId } = req.params;
        if (!VALID_ID_REGEX.test(reservationId)) {
          res.status(400).json({ error: 'Invalid reservation ID' });
          return;
        }
        const body = (req.body || {}) as {
          reason?: unknown;
          referenceNumber?: unknown;
          contact?: unknown;
        };

        const firestoreRes = req.authUser
          ? await getFirestoreDoc(`reservations/${reservationId}`, req.authUser.idToken).catch(
              () => null
            )
          : null;
        const storeRes = await getReservationFromStore(reservationId);
        const existing = storeRes || firestoreRes;

        if (!existing) {
          res.status(404).json({ error: 'Reservation not found' });
          return;
        }

        const isSignedInOwner = Boolean(req.authUser && existing.customerId === req.authUser.uid);
        const isVerifiedGuest =
          typeof body.referenceNumber === 'string' &&
          typeof body.contact === 'string' &&
          body.referenceNumber.trim().toUpperCase() ===
            String(existing.referenceNumber || '').trim().toUpperCase() &&
          doesReservationMatchContact(existing, body.contact);

        if (!isSignedInOwner && !isVerifiedGuest) {
          res.status(403).json({ error: 'Not authorized to cancel this reservation' });
          return;
        }

        const currentStatus = String(existing.status || 'PENDING');
        if (['COMPLETED', 'REJECTED', 'CANCELLED', 'NO-SHOW'].includes(currentStatus)) {
          res.status(400).json({
            error: `Cannot cancel a reservation that is already ${currentStatus}.`,
          });
          return;
        }

        const reasonClean =
          typeof body.reason === 'string' ? body.reason.trim().slice(0, 300) : '';
        const nowIso = new Date().toISOString();
        const prevNotifs = Array.isArray(existing.notifications)
          ? (existing.notifications as Array<Record<string, unknown>>)
          : [];
        const nextNotifs = [
          ...prevNotifs.slice(-18),
          {
            id: `notif-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            type: 'CANCELLED',
            title: 'Reservation Cancelled',
            message: reasonClean
              ? `You cancelled this reservation. Reason: ${reasonClean}`
              : 'You cancelled this reservation request.',
            createdAt: nowIso,
          },
        ];

        const updated = await upsertReservationInStore(reservationId, {
          ...existing,
          status: 'CANCELLED',
          cancelledBy: 'CUSTOMER',
          ...(reasonClean ? { rejectionReason: reasonClean } : {}),
          notifications: nextNotifs,
        });

        if (firestoreRes && req.authUser) {
          const updateMaskFields = [
            'status',
            'cancelledBy',
            'notifications',
            'updatedAt',
            ...(reasonClean ? ['rejectionReason'] : []),
          ];
          await commitFirestoreWrites(
            [
              {
                docPath: `reservations/${reservationId}`,
                updateMaskFields,
                serverTimestampFields: ['updatedAt'],
                data: {
                  status: 'CANCELLED',
                  cancelledBy: 'CUSTOMER',
                  notifications: nextNotifs,
                  ...(reasonClean ? { rejectionReason: reasonClean } : {}),
                },
              },
            ],
            req.authUser.idToken
          ).catch(() => {});
        }

        res.json({ reservation: sanitizeReservationForCustomer(updated) });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Could not cancel reservation',
        });
      }
    }
  );

  app.get('/api/staff/reservations', requireStaffAuth, async (_req, res, next) => {
    try {
      res.json({ reservations: await getAllReservationsFromStore() });
    } catch (err) {
      next(err);
    }
  });

  app.patch(
    '/api/staff/reservations/:reservationId',
    strictMutationLimiter,
    requireStaffAuth,
    async (req, res, next) => {
      try {
        const { reservationId } = req.params;
        if (!VALID_ID_REGEX.test(reservationId)) {
          res.status(400).json({ error: 'Invalid reservation ID' });
          return;
        }

        const body = (req.body || {}) as {
          status?: unknown;
          rejectionReason?: unknown;
          staffNotes?: unknown;
          customerNotes?: unknown;
          reservationDate?: unknown;
          arrivalTime?: unknown;
          partySize?: unknown;
          existingReservation?: Record<string, unknown>;
        };

        const storeExisting = await getReservationFromStore(reservationId);
        const base =
          storeExisting ||
          (body.existingReservation && typeof body.existingReservation === 'object'
            ? body.existingReservation
            : null);

        if (!base) {
          res.status(404).json({ error: 'Reservation not found' });
          return;
        }

        const prevStatus = String(base.status || 'PENDING');
        let nextStatus = prevStatus;
        if (typeof body.status === 'string') {
          if (
            !ALL_RESERVATION_STATUSES.includes(
              body.status as (typeof ALL_RESERVATION_STATUSES)[number]
            )
          ) {
            res.status(400).json({ error: 'Invalid reservation status' });
            return;
          }
          nextStatus = body.status;
        }

        const nextDate =
          typeof body.reservationDate === 'string' && ISO_DATE_REGEX.test(body.reservationDate.trim())
            ? body.reservationDate.trim()
            : String(base.reservationDate || '');
        const nextTime =
          typeof body.arrivalTime === 'string' && TIME_24_REGEX.test(body.arrivalTime.trim())
            ? body.arrivalTime.trim()
            : String(base.arrivalTime || '');
        const rawParty =
          body.partySize !== undefined ? Math.floor(Number(body.partySize)) : Number(base.partySize || 1);
        if (!Number.isFinite(rawParty) || rawParty < 1 || rawParty > 100) {
          res.status(400).json({ error: 'Party size must be between 1 and 100' });
          return;
        }

        const nextStaffNotes =
          typeof body.staffNotes === 'string'
            ? body.staffNotes.trim().slice(0, 800)
            : typeof base.staffNotes === 'string'
            ? base.staffNotes
            : '';
        const nextCustomerNotes =
          typeof body.customerNotes === 'string'
            ? body.customerNotes.trim().slice(0, 800)
            : typeof base.customerNotes === 'string'
            ? base.customerNotes
            : '';

        const reasonInput =
          typeof body.rejectionReason === 'string' ? body.rejectionReason.trim().slice(0, 300) : '';
        let nextRejectionReason =
          typeof base.rejectionReason === 'string' ? base.rejectionReason : '';
        if (nextStatus === 'REJECTED' || nextStatus === 'CANCELLED') {
          if (reasonInput) nextRejectionReason = reasonInput;
        } else if (nextStatus === 'CONFIRMED') {
          nextRejectionReason = '';
        }

        const nowIso = new Date().toISOString();
        const prevNotifs = Array.isArray(base.notifications)
          ? (base.notifications as Array<Record<string, unknown>>)
          : [];
        let nextNotifs = prevNotifs;

        const statusChanged = nextStatus !== prevStatus;
        const detailsChanged =
          nextDate !== String(base.reservationDate || '') ||
          nextTime !== String(base.arrivalTime || '') ||
          rawParty !== Number(base.partySize || 1);

        const addNotification = (type: string, title: string, message: string) => {
          nextNotifs = [
            ...nextNotifs.slice(-18),
            {
              id: `notif-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
              type,
              title,
              message,
              createdAt: nowIso,
            },
          ];
        };

        if (statusChanged) {
          switch (nextStatus) {
            case 'CONFIRMED':
              addNotification(
                'CONFIRMED',
                'Reservation Confirmed',
                `Kisinia staff confirmed your table for ${nextDate} at ${nextTime} (${rawParty} ${
                  rawParty === 1 ? 'guest' : 'guests'
                }).`
              );
              break;
            case 'REJECTED':
              addNotification(
                'REJECTED',
                'Reservation Declined',
                nextRejectionReason ||
                  'Kisinia Restaurant is unable to accommodate this reservation time.'
              );
              break;
            case 'CANCELLED':
              addNotification(
                'CANCELLED',
                'Reservation Cancelled by Restaurant',
                nextRejectionReason || 'This reservation was cancelled by Kisinia staff.'
              );
              break;
            case 'ARRIVED':
              addNotification(
                'ARRIVED',
                'Guest Checked In',
                'Your party has checked in at Kisinia Restaurant.'
              );
              break;
            case 'COMPLETED':
              addNotification(
                'COMPLETED',
                'Visit Completed',
                'Thank you for dining with Kisinia Restaurant!'
              );
              break;
            case 'NO-SHOW':
              addNotification(
                'NO-SHOW',
                'Marked as No-Show',
                'This reservation was marked as no-show after the scheduled arrival time.'
              );
              break;
            default:
              addNotification(
                'UPDATED',
                'Reservation Updated',
                `Your reservation status is now ${nextStatus}.`
              );
          }
        } else if (detailsChanged) {
          addNotification(
            'UPDATED',
            'Reservation Details Updated',
            `Kisinia staff updated your booking to ${nextDate} at ${nextTime} for ${rawParty} ${
              rawParty === 1 ? 'guest' : 'guests'
            }.`
          );
        }

        const patchPayload: Record<string, unknown> = {
          ...base,
          status: nextStatus,
          reservationDate: nextDate,
          arrivalTime: nextTime,
          partySize: rawParty,
          notifications: nextNotifs,
          ...(nextStaffNotes ? { staffNotes: nextStaffNotes } : { staffNotes: '' }),
          ...(nextCustomerNotes ? { customerNotes: nextCustomerNotes } : {}),
          ...(nextStatus === 'CANCELLED' && statusChanged ? { cancelledBy: 'STAFF' } : {}),
          ...(nextRejectionReason ? { rejectionReason: nextRejectionReason } : { rejectionReason: '' }),
        };

        const saved = await upsertReservationInStore(reservationId, patchPayload);
        res.json({ reservation: saved });
      } catch (err) {
        next(err);
      }
    }
  );

  // Ensure unmatched /api/* routes and middleware errors always return JSON, never HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({
        error:
          err.code === 'LIMIT_FILE_SIZE'
            ? 'Image exceeds the maximum 8 MB upload size limit.'
            : `Upload error: ${err.message}`,
      });
      return;
    }
    const status =
      typeof (err as { status?: number })?.status === 'number'
        ? (err as { status: number }).status
        : 500;
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    res.status(status).json({ error: message });
  });

  return app;
}
