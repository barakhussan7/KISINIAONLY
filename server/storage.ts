import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
import path from 'node:path';

export const STORAGE_BUCKETS = {
  RESTAURANT_LOGOS: 'restaurant-logos',
  RESTAURANT_COVERS: 'restaurant-covers',
  FOOD_IMAGES: 'food-images',
  PROMOTION_IMAGES: 'promotion-images',
  CUSTOMER_AVATARS: 'customer-avatars',
  PLATFORM_ASSETS: 'platform-assets',
  GALLERY_IMAGES: 'gallery-images',
} as const;

export type StorageBucketName = (typeof STORAGE_BUCKETS)[keyof typeof STORAGE_BUCKETS];

export const BUCKET_RULES: Record<
  StorageBucketName,
  { public: boolean; maxBytes: number; allowedMimes: string[] }
> = {
  'restaurant-logos': {
    public: true,
    maxBytes: 5 * 1024 * 1024, // 5 MB
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
  },
  'restaurant-covers': {
    public: true,
    maxBytes: 8 * 1024 * 1024, // 8 MB
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
  },
  'food-images': {
    public: true,
    maxBytes: 5 * 1024 * 1024, // 5 MB
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
  },
  'promotion-images': {
    public: true,
    maxBytes: 8 * 1024 * 1024, // 8 MB
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
  },
  'customer-avatars': {
    public: false, // Private bucket -> signed URLs
    maxBytes: 3 * 1024 * 1024, // 3 MB
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
  },
  'platform-assets': {
    public: true,
    maxBytes: 8 * 1024 * 1024, // 8 MB
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
  },
  'gallery-images': {
    public: true,
    maxBytes: 8 * 1024 * 1024, // 8 MB
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
  },
};

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

let adminSupabaseClient: SupabaseClient | null = null;
let bucketsEnsured = false;

export function normalizeSupabaseUrl(raw?: string): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  const dashboardMatch = trimmed.match(
    /^https?:\/\/(?:app\.)?supabase\.com\/(?:dashboard\/)?project\/([a-z0-9]+)/i
  );
  if (dashboardMatch?.[1]) {
    return `https://${dashboardMatch[1]}.supabase.co`;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.origin;
  } catch {
    return trimmed;
  }
}

function formatSupabaseErrorMessage(rawMessage: string, fallback: string): string {
  const msg = rawMessage || fallback;
  if (msg.includes('<!doctype') || msg.includes('<html') || msg.includes("Unexpected token '<'")) {
    return 'Supabase Storage returned HTML instead of API JSON. Verify that SUPABASE_URL is your Project API URL (https://<project-ref>.supabase.co) and SUPABASE_SERVICE_ROLE_KEY is valid.';
  }
  return msg;
}

export function getSupabaseUrlDiagnostics(): {
  serverUrl: string;
  viteUrl: string;
  supabaseHost: string | null;
  viteSupabaseHost: string | null;
  urlMismatch: boolean;
} {
  const rawServer = (process.env.SUPABASE_URL || '').trim();
  const rawVite = (process.env.VITE_SUPABASE_URL || '').trim();
  const serverUrl = normalizeSupabaseUrl(rawServer || rawVite);
  const viteUrl = normalizeSupabaseUrl(rawVite);

  const safeHost = (u: string): string | null => {
    if (!u) return null;
    try {
      return new URL(u).hostname;
    } catch {
      return null;
    }
  };

  const explicitServerNormalized = normalizeSupabaseUrl(rawServer);
  const urlMismatch = Boolean(
    explicitServerNormalized && viteUrl && explicitServerNormalized !== viteUrl
  );

  return {
    serverUrl,
    viteUrl,
    supabaseHost: safeHost(serverUrl),
    viteSupabaseHost: safeHost(viteUrl),
    urlMismatch,
  };
}

export function isSupabaseStorageConfigured(): boolean {
  const { serverUrl } = getSupabaseUrlDiagnostics();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return Boolean(serverUrl && serviceKey && serverUrl.startsWith('http'));
}

export function getMissingSupabaseVars(): string[] {
  const missing: string[] = [];
  if (!normalizeSupabaseUrl(process.env.VITE_SUPABASE_URL)) missing.push('VITE_SUPABASE_URL');
  if (!(process.env.VITE_SUPABASE_ANON_KEY || '').trim()) missing.push('VITE_SUPABASE_ANON_KEY');
  if (!normalizeSupabaseUrl(process.env.SUPABASE_URL)) missing.push('SUPABASE_URL');
  if (!(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  return missing;
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  if (!isSupabaseStorageConfigured()) return null;
  return getAdminClient();
}

export async function getSupabaseStorageDiagnostics(): Promise<{
  configured: boolean;
  reachable: boolean;
  bucketsCount: number;
  bucketNames: string[];
  supabaseHost: string | null;
  viteSupabaseHost: string | null;
  urlMismatch: boolean;
  error?: string;
}> {
  const urlDiag = getSupabaseUrlDiagnostics();
  if (!isSupabaseStorageConfigured()) {
    return {
      configured: false,
      reachable: false,
      bucketsCount: 0,
      bucketNames: [],
      supabaseHost: urlDiag.supabaseHost,
      viteSupabaseHost: urlDiag.viteSupabaseHost,
      urlMismatch: urlDiag.urlMismatch,
    };
  }
  try {
    const client = getAdminClient();
    const { data, error } = await client.storage.listBuckets();
    if (error) {
      return {
        configured: true,
        reachable: false,
        bucketsCount: 0,
        bucketNames: [],
        supabaseHost: urlDiag.supabaseHost,
        viteSupabaseHost: urlDiag.viteSupabaseHost,
        urlMismatch: urlDiag.urlMismatch,
        error: formatSupabaseErrorMessage(error.message, 'Failed to list storage buckets'),
      };
    }
    const bucketNames = (data || []).map((b) => b.name);
    return {
      configured: true,
      reachable: true,
      bucketsCount: bucketNames.length,
      bucketNames,
      supabaseHost: urlDiag.supabaseHost,
      viteSupabaseHost: urlDiag.viteSupabaseHost,
      urlMismatch: urlDiag.urlMismatch,
    };
  } catch (err) {
    return {
      configured: true,
      reachable: false,
      bucketsCount: 0,
      bucketNames: [],
      supabaseHost: urlDiag.supabaseHost,
      viteSupabaseHost: urlDiag.viteSupabaseHost,
      urlMismatch: urlDiag.urlMismatch,
      error: err instanceof Error ? err.message : 'Storage check failed',
    };
  }
}

function getAdminClient(): SupabaseClient {
  if (adminSupabaseClient) return adminSupabaseClient;
  const url = normalizeSupabaseUrl(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL);
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !serviceKey) {
    throw new Error(
      'Supabase Storage is not configured. Please set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VITE_SUPABASE_URL, and VITE_SUPABASE_ANON_KEY.'
    );
  }
  adminSupabaseClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return adminSupabaseClient;
}

export async function ensureStorageBuckets(): Promise<void> {
  if (bucketsEnsured || !isSupabaseStorageConfigured()) return;
  const client = getAdminClient();
  const { data: existingBuckets, error: listErr } = await client.storage.listBuckets();
  if (listErr) {
    throw new Error(formatSupabaseErrorMessage(listErr.message, 'Failed to list Supabase Storage buckets'));
  }
  const existingSet = new Set((existingBuckets || []).map((b) => b.name));

  for (const [bucketName, rules] of Object.entries(BUCKET_RULES)) {
    if (!existingSet.has(bucketName)) {
      const { error: createErr } = await client.storage.createBucket(bucketName, {
        public: rules.public,
        fileSizeLimit: rules.maxBytes,
        allowedMimeTypes: rules.allowedMimes,
      });
      if (createErr && !createErr.message.toLowerCase().includes('already exists')) {
        throw new Error(
          formatSupabaseErrorMessage(createErr.message, `Failed to initialize bucket ${bucketName}`)
        );
      }
    }
  }
  bucketsEnsured = true;
}

export function sanitizeSegment(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleaned || cleaned.includes('..')) {
    throw new Error('Invalid storage path identifier');
  }
  return cleaned;
}

export function normalizeStoragePath(storagePath: string): string {
  if (!storagePath || storagePath.includes('\0') || storagePath.includes('..') || storagePath.startsWith('/')) {
    throw new Error('Unsafe storage path rejected');
  }
  const normalized = path.posix.normalize(storagePath);
  if (normalized.startsWith('..') || normalized.startsWith('/')) {
    throw new Error('Path traversal blocked');
  }
  return normalized;
}

function verifyImageMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'image/avif') {
    return buffer.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  return false;
}

export async function uploadImageObject(params: {
  bucket: StorageBucketName;
  folder: string;
  buffer: Buffer;
  mimeType: string;
  previousPath?: string;
}): Promise<{ bucket: StorageBucketName; path: string; url: string; isPrivate: boolean }> {
  const rule = BUCKET_RULES[params.bucket];
  if (!rule) {
    throw new Error('Unsupported storage bucket');
  }
  if (!rule.allowedMimes.includes(params.mimeType)) {
    throw new Error(`Unsupported file type ${params.mimeType}. Allowed: ${rule.allowedMimes.join(', ')}`);
  }
  if (params.buffer.byteLength === 0 || params.buffer.byteLength > rule.maxBytes) {
    throw new Error(
      `File size exceeds the ${Math.round(rule.maxBytes / (1024 * 1024))} MB limit for ${params.bucket}`
    );
  }
  if (!verifyImageMagicBytes(params.buffer, params.mimeType)) {
    throw new Error('File contents do not match declared image MIME type');
  }

  await ensureStorageBuckets();
  const client = getAdminClient();
  const safeFolder = sanitizeSegment(params.folder);
  const ext = MIME_TO_EXT[params.mimeType] || 'jpg';
  const uniqueName = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const objectPath = normalizeStoragePath(`${safeFolder}/${uniqueName}`);

  const { error } = await client.storage.from(params.bucket).upload(objectPath, params.buffer, {
    contentType: params.mimeType,
    upsert: false,
    cacheControl: '3600',
  });

  if (error) {
    throw new Error(`Supabase upload failed: ${formatSupabaseErrorMessage(error.message, 'Upload failed')}`);
  }

  // Note: We intentionally do NOT delete params.previousPath during upload.
  // Deleting immediately on file select breaks existing items if the user cancels editing,
  // fails validation/save, or reuses a default/shared path when creating another item.
  // Orphaned asset cleanup is handled safely by callers ONLY after a successful DB save.


  if (!rule.public) {
    const { data: signedData, error: signedErr } = await client.storage
      .from(params.bucket)
      .createSignedUrl(objectPath, 60 * 60 * 24 * 7);
    if (signedErr || !signedData?.signedUrl) {
      throw new Error(
        formatSupabaseErrorMessage(
          signedErr?.message || '',
          'Uploaded private avatar but failed to generate signed URL'
        )
      );
    }
    return { bucket: params.bucket, path: objectPath, url: signedData.signedUrl, isPrivate: true };
  }

  const { data: pubData } = client.storage.from(params.bucket).getPublicUrl(objectPath);
  return { bucket: params.bucket, path: objectPath, url: pubData.publicUrl, isPrivate: false };
}

export async function deleteImageObject(bucket: StorageBucketName, objectPath: string): Promise<void> {
  if (!isSupabaseStorageConfigured()) {
    throw new Error('Supabase Storage is not configured on the server.');
  }
  const safePath = normalizeStoragePath(objectPath);
  const client = getAdminClient();
  const { error } = await client.storage.from(bucket).remove([safePath]);
  if (error) {
    throw new Error(`Failed to delete stored object: ${formatSupabaseErrorMessage(error.message, 'Delete failed')}`);
  }
}

export async function getSignedImageUrl(
  bucket: StorageBucketName,
  objectPath: string,
  expiresInSeconds = 3600
): Promise<string> {
  if (!isSupabaseStorageConfigured()) {
    throw new Error('Supabase Storage is not configured on the server.');
  }
  const safePath = normalizeStoragePath(objectPath);
  const client = getAdminClient();
  const { data, error } = await client.storage
    .from(bucket)
    .createSignedUrl(safePath, expiresInSeconds);
  if (error || !data?.signedUrl) {
    throw new Error(
      `Failed to sign image URL: ${formatSupabaseErrorMessage(error?.message || '', 'unknown error')}`
    );
  }
  return data.signedUrl;
}
