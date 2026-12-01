import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseAdminClient, isSupabaseStorageConfigured } from './storage.ts';

const WORKSPACE_DATA_DIR = path.resolve(process.cwd(), '.data');
const TMP_DATA_DIR = path.join(os.tmpdir(), 'kisinia-data');

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

const TABLE_STORE_ITEMS = 'kisinia_store_items';
const TABLE_STAFF_CREDENTIALS = 'kisinia_staff_credentials';
const TABLE_REVOKED_TOKENS = 'kisinia_revoked_tokens';

const PUBLIC_COLLECTIONS = [
  'meta',
  'settings',
  'categories',
  'products',
  'promotions',
  'gallery',
  'instagramPosts',
  'reviews',
] as const;

export function isProductionRuntime(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.VERCEL === '1' || env.NODE_ENV === 'production';
}

export function isStaffSessionSecretConfigured(): boolean {
  const configured = process.env.STAFF_SESSION_SECRET?.trim();
  return Boolean(configured && configured.length >= 16);
}

export function getSessionSecret(): string {
  const configured = process.env.STAFF_SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SESSION_SECRET;
}

function resolveWritableDataDir(): { dir: string; isEphemeralTmp: boolean } {
  if (process.env.VERCEL !== '1') {
    try {
      if (!fs.existsSync(WORKSPACE_DATA_DIR)) {
        fs.mkdirSync(WORKSPACE_DATA_DIR, { recursive: true });
      }
      fs.accessSync(WORKSPACE_DATA_DIR, fs.constants.W_OK);
      return { dir: WORKSPACE_DATA_DIR, isEphemeralTmp: false };
    } catch {
      // Fall through to /tmp when deployment filesystem is read-only
    }
  }
  try {
    if (!fs.existsSync(TMP_DATA_DIR)) {
      fs.mkdirSync(TMP_DATA_DIR, { recursive: true });
    }
  } catch {
    // Ignore mkdir failures in restricted sandboxes
  }
  return { dir: TMP_DATA_DIR, isEphemeralTmp: true };
}

function getCredentialsFilePath(): string {
  return path.join(resolveWritableDataDir().dir, 'staff-credentials.json');
}

function getStoreFilePath(): string {
  return path.join(resolveWritableDataDir().dir, 'kisinia-store.json');
}

export interface StoredStaffCredentials {
  username: string;
  salt: string;
  passwordHash: string;
  tokenVersion: number;
  updatedAt: string;
}

export function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

export function constantTimeMatchHex(aHex: string, bHex: string): boolean {
  const aBuf = Buffer.from(aHex, 'hex');
  const bBuf = Buffer.from(bHex, 'hex');
  if (aBuf.length === 0 || aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export function constantTimeMatchString(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function readLocalCredentialsIfPresent(): StoredStaffCredentials | null {
  const candidates = [
    path.join(WORKSPACE_DATA_DIR, 'staff-credentials.json'),
    path.join(TMP_DATA_DIR, 'staff-credentials.json'),
  ];
  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    try {
      const parsed = JSON.parse(
        fs.readFileSync(filePath, 'utf8')
      ) as Partial<StoredStaffCredentials>;
      if (
        typeof parsed.username === 'string' &&
        typeof parsed.salt === 'string' &&
        typeof parsed.passwordHash === 'string' &&
        typeof parsed.tokenVersion === 'number'
      ) {
        return {
          username: parsed.username,
          salt: parsed.salt,
          passwordHash: parsed.passwordHash,
          tokenVersion: parsed.tokenVersion,
          updatedAt: parsed.updatedAt || new Date().toISOString(),
        };
      }
    } catch {
      // Ignore corrupted local cache
    }
  }
  return null;
}

function writeLocalCredentialsSafe(creds: StoredStaffCredentials): void {
  try {
    const target = getCredentialsFilePath();
    fs.writeFileSync(target, JSON.stringify(creds, null, 2), { mode: 0o600 });
  } catch {
    // Non-fatal in read-only / serverless runtimes
  }
}

function buildDefaultCredentials(): StoredStaffCredentials {
  const defaultUsername = (process.env.STAFF_DEFAULT_USERNAME || 'admin').trim() || 'admin';
  const defaultPassword = process.env.STAFF_DEFAULT_PASSWORD || '2026';
  const salt = crypto.randomBytes(16).toString('hex');
  return {
    username: defaultUsername,
    salt,
    passwordHash: hashPassword(defaultPassword, salt),
    tokenVersion: 1,
    updatedAt: new Date().toISOString(),
  };
}

function isMissingRelationError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table')
  );
}

export interface StorePersistenceDiagnostics {
  persistenceMode: 'supabase_postgres' | 'local_file' | 'ephemeral_tmp' | 'unconfigured';
  supabaseConfigured: boolean;
  supabaseReachable: boolean;
  supabaseTablesReady: boolean;
  missingTables: string[];
  sessionSecretConfigured: boolean;
  localJsonFallbackAllowed: boolean;
  error?: string;
}

let cachedTablesReady: { checkedAt: number; result: StorePersistenceDiagnostics } | null = null;
const TABLE_CHECK_TTL_MS = 15_000;

export async function getStorePersistenceDiagnostics(
  forceRefresh = false
): Promise<StorePersistenceDiagnostics> {
  const now = Date.now();
  if (!forceRefresh && cachedTablesReady && now - cachedTablesReady.checkedAt < TABLE_CHECK_TTL_MS) {
    return cachedTablesReady.result;
  }

  const sessionSecretConfigured = isStaffSessionSecretConfigured();
  const supabaseConfigured = isSupabaseStorageConfigured();
  const prod = isProductionRuntime();
  const localJsonFallbackAllowed = !prod;
  const fallbackMode: StorePersistenceDiagnostics['persistenceMode'] = prod
    ? 'unconfigured'
    : resolveWritableDataDir().isEphemeralTmp
    ? 'ephemeral_tmp'
    : 'local_file';

  if (!supabaseConfigured) {
    const result: StorePersistenceDiagnostics = {
      persistenceMode: fallbackMode,
      supabaseConfigured: false,
      supabaseReachable: false,
      supabaseTablesReady: false,
      missingTables: [TABLE_STORE_ITEMS, TABLE_STAFF_CREDENTIALS, TABLE_REVOKED_TOKENS],
      sessionSecretConfigured,
      localJsonFallbackAllowed,
      ...(prod
        ? {
            error:
              'Supabase Postgres is not configured for production. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.',
          }
        : {}),
    };
    cachedTablesReady = { checkedAt: now, result };
    return result;
  }

  const client = getSupabaseAdminClient();
  if (!client) {
    const result: StorePersistenceDiagnostics = {
      persistenceMode: fallbackMode,
      supabaseConfigured: false,
      supabaseReachable: false,
      supabaseTablesReady: false,
      missingTables: [TABLE_STORE_ITEMS, TABLE_STAFF_CREDENTIALS, TABLE_REVOKED_TOKENS],
      sessionSecretConfigured,
      localJsonFallbackAllowed,
    };
    cachedTablesReady = { checkedAt: now, result };
    return result;
  }

  const missingTables: string[] = [];
  let reachable = true;
  let lastError: string | undefined;

  for (const table of [TABLE_STORE_ITEMS, TABLE_STAFF_CREDENTIALS, TABLE_REVOKED_TOKENS]) {
    const { error, status } = await client.from(table).select('*').limit(1);
    if (error) {
      if (isMissingRelationError(error) || status === 404) {
        missingTables.push(table);
      } else {
        reachable = false;
        lastError = error.message || `HTTP ${status}`;
      }
    }
  }

  const tablesReady = reachable && missingTables.length === 0;
  const result: StorePersistenceDiagnostics = {
    persistenceMode: tablesReady ? 'supabase_postgres' : fallbackMode,
    supabaseConfigured: true,
    supabaseReachable: reachable,
    supabaseTablesReady: tablesReady,
    missingTables,
    sessionSecretConfigured,
    localJsonFallbackAllowed,
    ...(lastError ? { error: lastError } : {}),
  };

  cachedTablesReady = { checkedAt: now, result };
  return result;
}

async function getReadySupabaseDb(): Promise<SupabaseClient | null> {
  const diag = await getStorePersistenceDiagnostics();
  if (!diag.supabaseTablesReady) return null;
  return getSupabaseAdminClient();
}

function assertProductionDbReady(
  sb: SupabaseClient | null,
  diag: StorePersistenceDiagnostics,
  operation: string
): SupabaseClient | null {
  if (sb) return sb;
  if (isProductionRuntime()) {
    const missingDesc =
      diag.missingTables.length > 0
        ? `Missing Supabase tables: ${diag.missingTables.join(', ')}.`
        : 'Verify SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.';
    throw new Error(
      `Production persistence requires Supabase Postgres for ${operation}; local JSON fallback is disabled. ${diag.error || missingDesc}`
    );
  }
  return null;
}

export async function getStoreRecordSummary(): Promise<{
  totalItems: number;
  activeItemsByCollection: Record<string, number>;
  hasStaffCredentials: boolean;
} | null> {
  const sb = await getReadySupabaseDb();
  if (!sb) return null;

  const [{ data: itemRows, error: itemsErr }, { data: credRow, error: credErr }] =
    await Promise.all([
      sb.from(TABLE_STORE_ITEMS).select('collection, deleted').limit(5000),
      sb.from(TABLE_STAFF_CREDENTIALS).select('id').eq('id', 'primary').maybeSingle(),
    ]);

  if (itemsErr || credErr) {
    return null;
  }

  const activeItemsByCollection: Record<string, number> = {};
  const rows = Array.isArray(itemRows) ? itemRows : [];
  for (const row of rows) {
    const col = typeof row.collection === 'string' ? row.collection : 'unknown';
    if (!row.deleted) {
      activeItemsByCollection[col] = (activeItemsByCollection[col] || 0) + 1;
    }
  }

  return {
    totalItems: rows.length,
    activeItemsByCollection,
    hasStaffCredentials: Boolean(credRow),
  };
}

interface SupabaseCredentialRow {
  id: string;
  username: string;
  salt: string;
  password_hash: string;
  token_version: number;
  updated_at: string;
}

async function loadOrInitializeCredentials(): Promise<StoredStaffCredentials> {
  const diag = await getStorePersistenceDiagnostics();
  const sb = assertProductionDbReady(
    diag.supabaseTablesReady ? getSupabaseAdminClient() : null,
    diag,
    'staff authentication'
  );
  if (sb) {
    const { data, error } = await sb
      .from(TABLE_STAFF_CREDENTIALS)
      .select('id, username, salt, password_hash, token_version, updated_at')
      .eq('id', 'primary')
      .maybeSingle<SupabaseCredentialRow>();

    if (error) {
      if (isMissingRelationError(error)) {
        cachedTablesReady = null;
      }
      throw new Error(`Failed to load staff credentials from Supabase: ${error.message}`);
    }

    if (data) {
      return {
        username: data.username,
        salt: data.salt,
        passwordHash: data.password_hash,
        tokenVersion: data.token_version,
        updatedAt: data.updated_at,
      };
    }

    // Non-destructive one-time bootstrap from local seed (dev migration) or defaults
    const initial =
      (!isProductionRuntime() ? readLocalCredentialsIfPresent() : null) ??
      buildDefaultCredentials();
    const { error: upsertErr } = await sb.from(TABLE_STAFF_CREDENTIALS).upsert(
      {
        id: 'primary',
        username: initial.username,
        salt: initial.salt,
        password_hash: initial.passwordHash,
        token_version: initial.tokenVersion,
        updated_at: initial.updatedAt,
      },
      { onConflict: 'id', ignoreDuplicates: true }
    );
    if (upsertErr) {
      throw new Error(`Failed to initialize staff credentials in Supabase: ${upsertErr.message}`);
    }
    const { data: reloaded, error: reloadErr } = await sb
      .from(TABLE_STAFF_CREDENTIALS)
      .select('id, username, salt, password_hash, token_version, updated_at')
      .eq('id', 'primary')
      .maybeSingle<SupabaseCredentialRow>();
    if (reloadErr) {
      throw new Error(`Failed to verify initialized staff credentials: ${reloadErr.message}`);
    }
    if (reloaded) {
      return {
        username: reloaded.username,
        salt: reloaded.salt,
        passwordHash: reloaded.password_hash,
        tokenVersion: reloaded.token_version,
        updatedAt: reloaded.updated_at,
      };
    }
    return initial;
  }

  const localExisting = readLocalCredentialsIfPresent();
  if (localExisting) return localExisting;

  const initial = buildDefaultCredentials();
  writeLocalCredentialsSafe(initial);
  return initial;
}

async function saveCredentials(creds: StoredStaffCredentials): Promise<void> {
  const diag = await getStorePersistenceDiagnostics();
  const sb = assertProductionDbReady(
    diag.supabaseTablesReady ? getSupabaseAdminClient() : null,
    diag,
    'updating staff credentials'
  );
  if (sb) {
    const { error } = await sb.from(TABLE_STAFF_CREDENTIALS).upsert(
      {
        id: 'primary',
        username: creds.username,
        salt: creds.salt,
        password_hash: creds.passwordHash,
        token_version: creds.tokenVersion,
        updated_at: creds.updatedAt,
      },
      { onConflict: 'id' }
    );
    if (error) {
      if (isMissingRelationError(error)) {
        cachedTablesReady = null;
      }
      throw new Error(`Failed to persist staff credentials to database: ${error.message}`);
    }
    return;
  }
  writeLocalCredentialsSafe(creds);
}

export interface StaffTokenPayload {
  sub: 'kisinia-staff';
  username: string;
  ver: number;
  jti: string;
  iat: number;
  exp: number;
}

const revokedTokenIds = new Set<string>();

export const STAFF_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export function buildStaffToken(
  creds: Pick<StoredStaffCredentials, 'username' | 'tokenVersion'>,
  secretOverride?: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): string {
  const payload: StaffTokenPayload = {
    sub: 'kisinia-staff',
    username: creds.username,
    ver: creds.tokenVersion,
    jti: crypto.randomBytes(12).toString('hex'),
    iat: nowSeconds,
    exp: nowSeconds + STAFF_TOKEN_TTL_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', secretOverride || getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `kisinia_staff.${encodedPayload}.${signature}`;
}

export function signStaffToken(creds: StoredStaffCredentials): string {
  return buildStaffToken(creds);
}

export function parseAndVerifyTokenSignature(
  token: string,
  secretOverride?: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): StaffTokenPayload | null {
  if (!token || !token.startsWith('kisinia_staff.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', secretOverride || getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');

  if (!constantTimeMatchString(providedSig, expectedSig)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<StaffTokenPayload>;
    if (
      payload.sub !== 'kisinia-staff' ||
      typeof payload.username !== 'string' ||
      typeof payload.ver !== 'number' ||
      typeof payload.jti !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp < nowSeconds
    ) {
      return null;
    }
    return payload as StaffTokenPayload;
  } catch {
    return null;
  }
}

async function isTokenRevoked(jti: string): Promise<boolean> {
  if (revokedTokenIds.has(jti)) return true;
  const sb = await getReadySupabaseDb();
  if (!sb) return false;
  const { data } = await sb
    .from(TABLE_REVOKED_TOKENS)
    .select('jti')
    .eq('jti', jti)
    .maybeSingle();
  if (data) {
    revokedTokenIds.add(jti);
    return true;
  }
  return false;
}

export async function verifyStaffToken(
  token: string
): Promise<{ username: string; jti: string } | null> {
  const payload = parseAndVerifyTokenSignature(token);
  if (!payload) return null;
  if (await isTokenRevoked(payload.jti)) return null;

  const currentCreds = await loadOrInitializeCredentials();
  if (payload.ver !== currentCreds.tokenVersion) {
    return null;
  }
  return { username: currentCreds.username, jti: payload.jti };
}

export async function revokeStaffToken(token: string): Promise<void> {
  const payload = parseAndVerifyTokenSignature(token);
  if (!payload) return;
  revokedTokenIds.add(payload.jti);
  const sb = await getReadySupabaseDb();
  if (sb) {
    try {
      await sb.from(TABLE_REVOKED_TOKENS).upsert(
        {
          jti: payload.jti,
          expires_at: new Date(payload.exp * 1000).toISOString(),
        },
        { onConflict: 'jti' }
      );
    } catch {
      // Non-fatal revocation table miss
    }
  }
}

export async function verifyStaffLogin(
  username: string,
  password: string
): Promise<{ token: string; username: string } | null> {
  const creds = await loadOrInitializeCredentials();
  const normalizedInputUser = username.trim().toLowerCase();
  const normalizedStoredUser = creds.username.trim().toLowerCase();
  const userMatches = constantTimeMatchString(normalizedInputUser, normalizedStoredUser);
  const candidateHash = hashPassword(password, creds.salt);
  const passMatches = constantTimeMatchHex(candidateHash, creds.passwordHash);

  if (!userMatches || !passMatches) {
    return null;
  }

  return {
    token: signStaffToken(creds),
    username: creds.username,
  };
}

export async function updateStaffCredentials(params: {
  currentPassword: string;
  newUsername?: string;
  newPassword?: string;
}): Promise<{ token: string; username: string }> {
  const creds = await loadOrInitializeCredentials();
  const currentHash = hashPassword(params.currentPassword, creds.salt);
  if (!constantTimeMatchHex(currentHash, creds.passwordHash)) {
    throw new Error('Current password is incorrect');
  }

  const nextUsername = (params.newUsername ?? creds.username).trim();
  if (!/^[a-zA-Z0-9._-]{2,50}$/.test(nextUsername)) {
    throw new Error(
      'Username must be 2–50 characters and contain only letters, numbers, dots, underscores, or hyphens.'
    );
  }

  const nextPassword = params.newPassword ?? '';
  const hasNewPassword = nextPassword.length > 0;
  if (hasNewPassword && (nextPassword.length < 4 || nextPassword.length > 128)) {
    throw new Error('New password must be between 4 and 128 characters.');
  }

  if (!hasNewPassword && nextUsername === creds.username) {
    throw new Error('Enter a new username or a new password to update.');
  }

  const nextSalt = hasNewPassword ? crypto.randomBytes(16).toString('hex') : creds.salt;
  const nextHash = hasNewPassword ? hashPassword(nextPassword, nextSalt) : creds.passwordHash;

  const updated: StoredStaffCredentials = {
    username: nextUsername,
    salt: nextSalt,
    passwordHash: nextHash,
    tokenVersion: creds.tokenVersion + 1,
    updatedAt: new Date().toISOString(),
  };

  await saveCredentials(updated);

  return {
    token: signStaffToken(updated),
    username: updated.username,
  };
}

// --- Persistent Kisinia Store (Supabase Postgres primary, local/tmp JSON fallback) ---

export interface ServerKisiniaStore {
  seeded: boolean;
  settings: Record<string, unknown> | null;
  categories: Record<string, Record<string, unknown>>;
  deletedCategoryIds: string[];
  products: Record<string, Record<string, unknown>>;
  deletedProductIds: string[];
  promotions: Record<string, Record<string, unknown>>;
  deletedPromotionIds: string[];
  gallery: Record<string, Record<string, unknown>>;
  deletedGalleryIds: string[];
  instagramPosts: Record<string, Record<string, unknown>>;
  deletedInstagramIds: string[];
  orders: Record<string, Record<string, unknown>>;
  payments: Record<string, Record<string, unknown>>;
  reviews: Record<string, Record<string, unknown>>;
  reservations: Record<string, Record<string, unknown>>;
}

export interface StoreItemRow {
  collection: string;
  id: string;
  data: Record<string, unknown>;
  deleted: boolean;
  updated_at?: string;
}

export function emptyStore(): ServerKisiniaStore {
  return {
    seeded: false,
    settings: null,
    categories: {},
    deletedCategoryIds: [],
    products: {},
    deletedProductIds: [],
    promotions: {},
    deletedPromotionIds: [],
    gallery: {},
    deletedGalleryIds: [],
    instagramPosts: {},
    deletedInstagramIds: [],
    orders: {},
    payments: {},
    reviews: {},
    reservations: {},
  };
}

export function applyStoreRecordsToState(rows: StoreItemRow[]): ServerKisiniaStore {
  const store = emptyStore();
  for (const row of rows) {
    if (!row || typeof row.collection !== 'string' || typeof row.id !== 'string') continue;
    const data = (row.data && typeof row.data === 'object' ? row.data : {}) as Record<
      string,
      unknown
    >;

    if (row.collection === 'meta' && row.id === 'seeded' && !row.deleted) {
      store.seeded = Boolean(data.seeded);
    } else if (row.collection === 'settings' && row.id === 'platform' && !row.deleted) {
      store.settings = data;
    } else if (row.collection === 'categories') {
      if (row.deleted) store.deletedCategoryIds.push(row.id);
      else store.categories[row.id] = { ...data, id: row.id };
    } else if (row.collection === 'products') {
      if (row.deleted) store.deletedProductIds.push(row.id);
      else store.products[row.id] = { ...data, id: row.id };
    } else if (row.collection === 'promotions') {
      if (row.deleted) store.deletedPromotionIds.push(row.id);
      else store.promotions[row.id] = { ...data, id: row.id };
    } else if (row.collection === 'gallery') {
      if (row.deleted) store.deletedGalleryIds.push(row.id);
      else store.gallery[row.id] = { ...data, id: row.id };
    } else if (row.collection === 'instagramPosts') {
      if (row.deleted) store.deletedInstagramIds.push(row.id);
      else store.instagramPosts[row.id] = { ...data, id: row.id };
    } else if (row.collection === 'orders' && !row.deleted) {
      store.orders[row.id] = { ...data, id: row.id };
    } else if (row.collection === 'payments' && !row.deleted) {
      store.payments[row.id] = { ...data, id: row.id };
    } else if (row.collection === 'reviews' && !row.deleted) {
      store.reviews[row.id] = { ...data, id: row.id };
    } else if (row.collection === 'reservations' && !row.deleted) {
      store.reservations[row.id] = { ...data, id: row.id };
    }
  }
  return store;
}

export function extractStoreRowsFromSnapshot(snapshot: ServerKisiniaStore): StoreItemRow[] {
  const now = new Date().toISOString();
  const rows: StoreItemRow[] = [];

  if (snapshot.seeded) {
    rows.push({ collection: 'meta', id: 'seeded', data: { seeded: true }, deleted: false, updated_at: now });
  }
  if (snapshot.settings) {
    rows.push({ collection: 'settings', id: 'platform', data: snapshot.settings, deleted: false, updated_at: now });
  }

  const pushMap = (collection: string, map: Record<string, Record<string, unknown>>, deletedIds: string[] = []) => {
    for (const [id, data] of Object.entries(map)) {
      rows.push({ collection, id, data: { ...data, id }, deleted: false, updated_at: now });
    }
    for (const id of deletedIds) {
      if (!map[id]) {
        rows.push({ collection, id, data: {}, deleted: true, updated_at: now });
      }
    }
  };

  pushMap('categories', snapshot.categories, snapshot.deletedCategoryIds);
  pushMap('products', snapshot.products, snapshot.deletedProductIds);
  pushMap('promotions', snapshot.promotions, snapshot.deletedPromotionIds);
  pushMap('gallery', snapshot.gallery, snapshot.deletedGalleryIds);
  pushMap('instagramPosts', snapshot.instagramPosts, snapshot.deletedInstagramIds);
  pushMap('orders', snapshot.orders);
  pushMap('payments', snapshot.payments);
  pushMap('reviews', snapshot.reviews);
  pushMap('reservations', snapshot.reservations);

  return rows;
}

function readLocalStoreFile(): ServerKisiniaStore | null {
  const candidates = [
    path.join(WORKSPACE_DATA_DIR, 'kisinia-store.json'),
    path.join(TMP_DATA_DIR, 'kisinia-store.json'),
  ];
  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<ServerKisiniaStore>;
      return {
        ...emptyStore(),
        ...parsed,
      };
    } catch {
      // Ignore invalid local JSON
    }
  }
  return null;
}

function writeLocalStore(store: ServerKisiniaStore): void {
  try {
    const filePath = getStoreFilePath();
    fs.writeFileSync(filePath, JSON.stringify(store, null, 2));
  } catch {
    // Non-fatal in read-only serverless environments
  }
}

let localMigrationAttempted = false;

async function migrateLocalStoreToSupabaseIfEmpty(sb: SupabaseClient): Promise<void> {
  if (localMigrationAttempted) return;
  localMigrationAttempted = true;

  const localSnapshot = readLocalStoreFile();
  if (!localSnapshot) return;

  const { count, error } = await sb
    .from(TABLE_STORE_ITEMS)
    .select('*', { count: 'exact', head: true });
  if (error || (count ?? 0) > 0) return;

  const rows = extractStoreRowsFromSnapshot(localSnapshot);
  if (rows.length === 0) return;

  await sb
    .from(TABLE_STORE_ITEMS)
    .upsert(rows, { onConflict: 'collection,id', ignoreDuplicates: true });
}

async function readCollectionsFromStore(
  collections?: readonly string[]
): Promise<ServerKisiniaStore> {
  const diag = await getStorePersistenceDiagnostics();
  const sb = assertProductionDbReady(
    diag.supabaseTablesReady ? getSupabaseAdminClient() : null,
    diag,
    'reading Kisinia store collections'
  );
  if (sb) {
    if (!isProductionRuntime()) {
      await migrateLocalStoreToSupabaseIfEmpty(sb);
    }
    let query = sb
      .from(TABLE_STORE_ITEMS)
      .select('collection, id, data, deleted, updated_at')
      .limit(5000);
    if (collections && collections.length > 0) {
      query = query.in('collection', [...collections]);
    }
    const { data, error } = await query.returns<StoreItemRow[]>();
    if (error) {
      if (isMissingRelationError(error)) {
        cachedTablesReady = null;
      }
      throw new Error(`Failed to read Kisinia store from Supabase: ${error.message}`);
    }
    return applyStoreRecordsToState(Array.isArray(data) ? data : []);
  }
  return readLocalStoreFile() ?? emptyStore();
}

async function upsertStoreItem(
  collection: string,
  id: string,
  data: Record<string, unknown>,
  deleted = false
): Promise<void> {
  const now = new Date().toISOString();
  const diag = await getStorePersistenceDiagnostics();
  const sb = assertProductionDbReady(
    diag.supabaseTablesReady ? getSupabaseAdminClient() : null,
    diag,
    `saving ${collection}/${id}`
  );
  if (sb) {
    const { error } = await sb.from(TABLE_STORE_ITEMS).upsert(
      {
        collection,
        id,
        data,
        deleted,
        updated_at: now,
      },
      { onConflict: 'collection,id' }
    );
    if (!error) {
      return;
    }
    if (isMissingRelationError(error)) {
      cachedTablesReady = null;
    }
    throw new Error(`Failed to save ${collection}/${id} to Supabase: ${error.message}`);
  }

  const s = readLocalStoreFile() ?? emptyStore();
  if (collection === 'settings' && id === 'platform') {
    s.settings = data;
  } else if (collection === 'meta' && id === 'seeded') {
    s.seeded = Boolean(data.seeded);
  } else if (collection === 'categories') {
    if (deleted) {
      delete s.categories[id];
      if (!s.deletedCategoryIds.includes(id)) s.deletedCategoryIds.push(id);
    } else {
      s.categories[id] = { ...data, id };
      s.deletedCategoryIds = s.deletedCategoryIds.filter((x) => x !== id);
    }
  } else if (collection === 'products') {
    if (deleted) {
      delete s.products[id];
      if (!s.deletedProductIds.includes(id)) s.deletedProductIds.push(id);
    } else {
      s.products[id] = { ...data, id };
      s.deletedProductIds = s.deletedProductIds.filter((x) => x !== id);
    }
  } else if (collection === 'promotions') {
    if (deleted) {
      delete s.promotions[id];
      if (!s.deletedPromotionIds.includes(id)) s.deletedPromotionIds.push(id);
    } else {
      s.promotions[id] = { ...data, id };
      s.deletedPromotionIds = s.deletedPromotionIds.filter((x) => x !== id);
    }
  } else if (collection === 'gallery') {
    if (deleted) {
      delete s.gallery[id];
      if (!s.deletedGalleryIds.includes(id)) s.deletedGalleryIds.push(id);
    } else {
      s.gallery[id] = { ...data, id };
      s.deletedGalleryIds = s.deletedGalleryIds.filter((x) => x !== id);
    }
  } else if (collection === 'instagramPosts') {
    if (deleted) {
      delete s.instagramPosts[id];
      if (!s.deletedInstagramIds.includes(id)) s.deletedInstagramIds.push(id);
    } else {
      s.instagramPosts[id] = { ...data, id };
      s.deletedInstagramIds = s.deletedInstagramIds.filter((x) => x !== id);
    }
  } else if (collection === 'orders') {
    s.orders[id] = { ...data, id };
  } else if (collection === 'payments') {
    s.payments[id] = { ...data, id };
  } else if (collection === 'reviews') {
    s.reviews[id] = { ...data, id };
  } else if (collection === 'reservations') {
    s.reservations[id] = { ...data, id };
  }
  writeLocalStore(s);
}

async function getSingleStoreItem(
  collection: string,
  id: string
): Promise<Record<string, unknown> | null> {
  const diag = await getStorePersistenceDiagnostics();
  const sb = assertProductionDbReady(
    diag.supabaseTablesReady ? getSupabaseAdminClient() : null,
    diag,
    `reading ${collection}/${id}`
  );
  if (sb) {
    const { data, error } = await sb
      .from(TABLE_STORE_ITEMS)
      .select('data, deleted')
      .eq('collection', collection)
      .eq('id', id)
      .maybeSingle<{ data: Record<string, unknown>; deleted: boolean }>();
    if (error) {
      if (isMissingRelationError(error)) {
        cachedTablesReady = null;
      }
      throw new Error(`Failed to read ${collection}/${id} from Supabase: ${error.message}`);
    }
    if (!data || data.deleted) return null;
    return { ...data.data, id };
  }
  const s = readLocalStoreFile() ?? emptyStore();
  if (collection === 'settings' && id === 'platform') return s.settings;
  const map = (s as unknown as Record<string, Record<string, Record<string, unknown>>>)[collection];
  return map?.[id] || null;
}

export async function getPublicKisiniaState() {
  const s = await readCollectionsFromStore(PUBLIC_COLLECTIONS);
  return {
    seeded: s.seeded,
    settings: s.settings,
    categories: Object.values(s.categories),
    deletedCategoryIds: s.deletedCategoryIds,
    products: Object.values(s.products),
    deletedProductIds: s.deletedProductIds,
    promotions: Object.values(s.promotions),
    deletedPromotionIds: s.deletedPromotionIds,
    galleryPhotos: Object.values(s.gallery),
    deletedGalleryIds: s.deletedGalleryIds,
    instagramPosts: Object.values(s.instagramPosts),
    deletedInstagramIds: s.deletedInstagramIds,
    reviews: Object.values(s.reviews),
  };
}

export async function getStaffOrdersAndPayments() {
  const s = await readCollectionsFromStore(['orders', 'payments']);
  const orders = Object.values(s.orders).sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
  const payments = Object.values(s.payments).sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
  return { orders, payments };
}

export async function getCustomerOrdersAndPayments(customerId: string) {
  const s = await readCollectionsFromStore(['orders', 'payments']);
  const orders = Object.values(s.orders)
    .filter((o) => o.customerId === customerId)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const payments = Object.values(s.payments)
    .filter((p) => p.customerId === customerId)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  return { orders, payments };
}

export async function recordPlacedOrderInStore(
  order: Record<string, unknown>,
  payment: Record<string, unknown>
): Promise<void> {
  if (typeof order.id === 'string') {
    await upsertStoreItem('orders', order.id, order);
  }
  if (typeof payment.id === 'string') {
    await upsertStoreItem('payments', payment.id, payment);
  }
}

export async function getOrderFromStore(orderId: string): Promise<Record<string, unknown> | null> {
  return getSingleStoreItem('orders', orderId);
}

export async function getPaymentFromStore(paymentId: string): Promise<Record<string, unknown> | null> {
  return getSingleStoreItem('payments', paymentId);
}

export async function updatePaymentInStore(
  paymentId: string,
  orderId: string,
  paymentRecordStatus: string,
  orderPaymentStatus: string,
  transactionReference: string
): Promise<void> {
  const now = new Date().toISOString();
  const existingPay = await getPaymentFromStore(paymentId);
  if (existingPay) {
    await upsertStoreItem('payments', paymentId, {
      ...existingPay,
      status: paymentRecordStatus,
      transactionReference,
      updatedAt: now,
    });
  }
  const existingOrder = await getOrderFromStore(orderId);
  if (existingOrder) {
    await upsertStoreItem('orders', orderId, {
      ...existingOrder,
      paymentStatus: orderPaymentStatus,
      updatedAt: now,
    });
  }
}

export async function updateOrderStatusInStore(
  orderId: string,
  nextStatus: string,
  rejectionReason?: string,
  existingSnapshot?: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const now = new Date().toISOString();
  const existing = await getOrderFromStore(orderId);
  const base = existing || existingSnapshot || { id: orderId };
  const updated: Record<string, unknown> = {
    ...base,
    id: orderId,
    orderStatus: nextStatus,
    updatedAt: now,
    ...(rejectionReason ? { rejectionReason: rejectionReason.slice(0, 300) } : {}),
  };
  await upsertStoreItem('orders', orderId, updated);
  return updated;
}

export async function markOrderCodPaidInStore(
  orderId: string,
  existingSnapshot?: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const now = new Date().toISOString();
  const existing = await getOrderFromStore(orderId);
  const base = existing || existingSnapshot || { id: orderId };
  const updated: Record<string, unknown> = {
    ...base,
    id: orderId,
    paymentStatus: 'PAID',
    updatedAt: now,
  };
  await upsertStoreItem('orders', orderId, updated);
  return updated;
}

export async function saveSettingsInStore(
  patch: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const existing = await getSingleStoreItem('settings', 'platform');
  const next = {
    ...(existing || {}),
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  await upsertStoreItem('settings', 'platform', next);
  return next;
}

export async function upsertCategoryInStore(
  id: string,
  cat: Record<string, unknown>
): Promise<void> {
  await upsertStoreItem('categories', id, { ...cat, id }, false);
}

export async function deleteCategoryInStore(id: string): Promise<void> {
  await upsertStoreItem('categories', id, {}, true);
}

export async function upsertProductInStore(
  id: string,
  product: Record<string, unknown>
): Promise<void> {
  const now = new Date().toISOString();
  const existing = (await getSingleStoreItem('products', id)) || {};
  await upsertStoreItem(
    'products',
    id,
    {
      ...existing,
      ...product,
      id,
      createdAt: existing.createdAt || product.createdAt || now,
      updatedAt: now,
    },
    false
  );
}

export async function deleteProductInStore(id: string): Promise<void> {
  await upsertStoreItem('products', id, {}, true);
}

export async function upsertPromotionInStore(
  id: string,
  promo: Record<string, unknown>
): Promise<void> {
  const now = new Date().toISOString();
  const existing = (await getSingleStoreItem('promotions', id)) || {};
  await upsertStoreItem(
    'promotions',
    id,
    {
      ...existing,
      ...promo,
      id,
      createdAt: existing.createdAt || promo.createdAt || now,
      updatedAt: now,
    },
    false
  );
}

export async function deletePromotionInStore(id: string): Promise<void> {
  await upsertStoreItem('promotions', id, {}, true);
}

export async function upsertGalleryPhotoInStore(
  id: string,
  photo: Record<string, unknown>
): Promise<void> {
  const now = new Date().toISOString();
  const existing = (await getSingleStoreItem('gallery', id)) || {};
  await upsertStoreItem(
    'gallery',
    id,
    {
      ...existing,
      ...photo,
      id,
      createdAt: existing.createdAt || photo.createdAt || now,
      updatedAt: now,
    },
    false
  );
}

export async function deleteGalleryPhotoInStore(id: string): Promise<void> {
  await upsertStoreItem('gallery', id, {}, true);
}

export async function upsertInstagramPostInStore(
  id: string,
  post: Record<string, unknown>
): Promise<void> {
  const now = new Date().toISOString();
  const existing = (await getSingleStoreItem('instagramPosts', id)) || {};
  await upsertStoreItem(
    'instagramPosts',
    id,
    {
      ...existing,
      ...post,
      id,
      createdAt: existing.createdAt || post.createdAt || now,
      updatedAt: now,
    },
    false
  );
}

export async function deleteInstagramPostInStore(id: string): Promise<void> {
  await upsertStoreItem('instagramPosts', id, {}, true);
}

export function mergeSeedBundleIntoSnapshot(
  current: ServerKisiniaStore,
  bundle: {
    settings: Record<string, unknown>;
    categories: Array<Record<string, unknown>>;
    products: Array<Record<string, unknown>>;
    promotions: Array<Record<string, unknown>>;
    galleryPhotos: Array<Record<string, unknown>>;
    instagramPosts: Array<Record<string, unknown>>;
  },
  options: { overwriteExisting?: boolean; nowIso?: string } = {}
): ServerKisiniaStore {
  const overwrite = Boolean(options.overwriteExisting);
  const now = options.nowIso || new Date().toISOString();
  const s: ServerKisiniaStore = {
    ...current,
    seeded: true,
    categories: { ...current.categories },
    deletedCategoryIds: overwrite ? [] : [...current.deletedCategoryIds],
    products: { ...current.products },
    deletedProductIds: overwrite ? [] : [...current.deletedProductIds],
    promotions: { ...current.promotions },
    deletedPromotionIds: overwrite ? [] : [...current.deletedPromotionIds],
    gallery: { ...current.gallery },
    deletedGalleryIds: overwrite ? [] : [...current.deletedGalleryIds],
    instagramPosts: { ...current.instagramPosts },
    deletedInstagramIds: overwrite ? [] : [...current.deletedInstagramIds],
  };

  if (overwrite || !s.settings) {
    s.settings = { ...bundle.settings, updatedAt: now };
  }
  for (const cat of bundle.categories) {
    if (
      typeof cat.id === 'string' &&
      (overwrite || (!s.categories[cat.id] && !s.deletedCategoryIds.includes(cat.id)))
    ) {
      s.categories[cat.id] = cat;
    }
  }
  for (const prod of bundle.products) {
    if (
      typeof prod.id === 'string' &&
      (overwrite || (!s.products[prod.id] && !s.deletedProductIds.includes(prod.id)))
    ) {
      s.products[prod.id] = { ...prod, createdAt: now, updatedAt: now };
    }
  }
  for (const promo of bundle.promotions) {
    if (
      typeof promo.id === 'string' &&
      (overwrite || (!s.promotions[promo.id] && !s.deletedPromotionIds.includes(promo.id)))
    ) {
      s.promotions[promo.id] = { ...promo, createdAt: now, updatedAt: now };
    }
  }
  for (const photo of bundle.galleryPhotos) {
    if (
      typeof photo.id === 'string' &&
      (overwrite || (!s.gallery[photo.id] && !s.deletedGalleryIds.includes(photo.id)))
    ) {
      s.gallery[photo.id] = { ...photo, createdAt: now, updatedAt: now };
    }
  }
  for (const post of bundle.instagramPosts) {
    if (
      typeof post.id === 'string' &&
      (overwrite || (!s.instagramPosts[post.id] && !s.deletedInstagramIds.includes(post.id)))
    ) {
      s.instagramPosts[post.id] = { ...post, createdAt: now, updatedAt: now };
    }
  }
  return s;
}

export async function seedBundleInStore(
  bundle: {
    settings: Record<string, unknown>;
    categories: Array<Record<string, unknown>>;
    products: Array<Record<string, unknown>>;
    promotions: Array<Record<string, unknown>>;
    galleryPhotos: Array<Record<string, unknown>>;
    instagramPosts: Array<Record<string, unknown>>;
  },
  options: { overwriteExisting?: boolean } = {}
): Promise<void> {
  const overwrite = Boolean(options.overwriteExisting);
  const now = new Date().toISOString();
  const diag = await getStorePersistenceDiagnostics();
  const sb = assertProductionDbReady(
    diag.supabaseTablesReady ? getSupabaseAdminClient() : null,
    diag,
    'seeding Kisinia data'
  );
  if (sb) {
    const rows: StoreItemRow[] = [
      {
        collection: 'meta',
        id: 'seeded',
        data: { seeded: true },
        deleted: false,
        updated_at: now,
      },
      {
        collection: 'settings',
        id: 'platform',
        data: { ...bundle.settings, updatedAt: now },
        deleted: false,
        updated_at: now,
      },
    ];
    for (const cat of bundle.categories) {
      if (typeof cat.id === 'string') {
        rows.push({ collection: 'categories', id: cat.id, data: cat, deleted: false, updated_at: now });
      }
    }
    for (const prod of bundle.products) {
      if (typeof prod.id === 'string') {
        rows.push({
          collection: 'products',
          id: prod.id,
          data: { ...prod, createdAt: now, updatedAt: now },
          deleted: false,
          updated_at: now,
        });
      }
    }
    for (const promo of bundle.promotions) {
      if (typeof promo.id === 'string') {
        rows.push({
          collection: 'promotions',
          id: promo.id,
          data: { ...promo, createdAt: now, updatedAt: now },
          deleted: false,
          updated_at: now,
        });
      }
    }
    for (const photo of bundle.galleryPhotos) {
      if (typeof photo.id === 'string') {
        rows.push({
          collection: 'gallery',
          id: photo.id,
          data: { ...photo, createdAt: now, updatedAt: now },
          deleted: false,
          updated_at: now,
        });
      }
    }
    for (const post of bundle.instagramPosts) {
      if (typeof post.id === 'string') {
        rows.push({
          collection: 'instagramPosts',
          id: post.id,
          data: { ...post, createdAt: now, updatedAt: now },
          deleted: false,
          updated_at: now,
        });
      }
    }
    const { error } = await sb
      .from(TABLE_STORE_ITEMS)
      .upsert(rows, { onConflict: 'collection,id', ignoreDuplicates: !overwrite });
    if (!error) {
      return;
    }
    if (isMissingRelationError(error)) {
      cachedTablesReady = null;
    }
    throw new Error(`Failed to seed Kisinia data into Supabase: ${error.message}`);
  }

  const current = readLocalStoreFile() ?? emptyStore();
  const merged = mergeSeedBundleIntoSnapshot(current, bundle, {
    overwriteExisting: overwrite,
    nowIso: now,
  });
  writeLocalStore(merged);
}

export async function getStoreProductById(
  productId: string
): Promise<Record<string, unknown> | null> {
  return getSingleStoreItem('products', productId);
}

export async function upsertReviewInStore(
  id: string,
  review: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const now = new Date().toISOString();
  const saved = {
    ...review,
    id,
    createdAt: review.createdAt || now,
  };
  await upsertStoreItem('reviews', id, saved);
  return saved;
}

export async function getAllReservationsFromStore(): Promise<Array<Record<string, unknown>>> {
  const s = await readCollectionsFromStore(['reservations']);
  return Object.values(s.reservations).sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
}

export async function getCustomerReservationsFromStore(
  customerId: string
): Promise<Array<Record<string, unknown>>> {
  const s = await readCollectionsFromStore(['reservations']);
  return Object.values(s.reservations)
    .filter((r) => r.customerId === customerId)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

export async function getReservationFromStore(
  reservationId: string
): Promise<Record<string, unknown> | null> {
  return getSingleStoreItem('reservations', reservationId);
}

export async function findReservationByReferenceFromStore(
  referenceNumber: string
): Promise<Record<string, unknown> | null> {
  const target = referenceNumber.trim().toUpperCase();
  if (!target) return null;
  const all = await getAllReservationsFromStore();
  return (
    all.find((r) => String(r.referenceNumber || '').trim().toUpperCase() === target) || null
  );
}

export async function upsertReservationInStore(
  id: string,
  reservation: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const now = new Date().toISOString();
  const existing = (await getReservationFromStore(id)) || {};
  const saved: Record<string, unknown> = {
    ...existing,
    ...reservation,
    id,
    createdAt: existing.createdAt || reservation.createdAt || now,
    updatedAt: now,
  };
  await upsertStoreItem('reservations', id, saved);
  return saved;
}
