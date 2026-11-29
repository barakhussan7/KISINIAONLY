import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_BUCKETS = {
  RESTAURANT_LOGOS: 'restaurant-logos',
  RESTAURANT_COVERS: 'restaurant-covers',
  FOOD_IMAGES: 'food-images',
  PROMOTION_IMAGES: 'promotion-images',
  CUSTOMER_AVATARS: 'customer-avatars',
  PLATFORM_ASSETS: 'platform-assets',
  GALLERY_IMAGES: 'gallery-images',
} as const;

export type SupabaseBucket = (typeof SUPABASE_BUCKETS)[keyof typeof SUPABASE_BUCKETS];

const SIZE_LIMIT_MB: Record<SupabaseBucket, number> = {
  'restaurant-logos': 5,
  'restaurant-covers': 8,
  'food-images': 5,
  'promotion-images': 8,
  'customer-avatars': 3,
  'platform-assets': 8,
  'gallery-images': 8,
};

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

let publicSupabaseClient: SupabaseClient | null = null;

function getPublicClient(): SupabaseClient | null {
  if (publicSupabaseClient) return publicSupabaseClient;
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !anonKey) return null;
  publicSupabaseClient = createClient(url, anonKey);
  return publicSupabaseClient;
}

export function validateImageFile(file: File, bucket: SupabaseBucket): string | null {
  if (!ALLOWED_MIMES.has(file.type)) {
    return 'Please select a JPEG, PNG, WebP, or AVIF image file.';
  }
  const maxMb = SIZE_LIMIT_MB[bucket];
  if (file.size > maxMb * 1024 * 1024) {
    return `Image exceeds the ${maxMb} MB limit for this upload slot.`;
  }
  return null;
}

export interface UploadedImageResult {
  bucket: SupabaseBucket;
  path: string;
  url: string;
  isPrivate: boolean;
}

async function parseJsonResponse<T>(res: Response, fallbackError: string): Promise<T> {
  const rawText = await res.text();
  const trimmed = rawText.trim();
  const looksLikeHtml =
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<!DOCTYPE') ||
    trimmed.startsWith('<html');

  if (!trimmed) {
    if (!res.ok) {
      throw new Error(`${fallbackError} (HTTP ${res.status})`);
    }
    return {} as T;
  }

  if (looksLikeHtml) {
    if (res.status === 413) {
      throw new Error(
        'Image file is too large for the upload gateway. Please choose a smaller image (under 4 MB).'
      );
    }
    if (!res.ok) {
      throw new Error(
        `${fallbackError} (server returned HTTP ${res.status} HTML page). Please try again.`
      );
    }
    throw new Error(
      'Upload endpoint returned the app HTML page instead of JSON. Please reload or use the active app server.'
    );
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    throw new Error(
      res.ok ? 'Server returned an invalid non-JSON response.' : `${fallbackError} (HTTP ${res.status})`
    );
  }
}

async function uploadViaServer(params: {
  file: File;
  bucket: SupabaseBucket;
  idToken: string;
  restaurantId?: string;
  previousPath?: string;
}): Promise<UploadedImageResult> {
  const validationError = validateImageFile(params.file, params.bucket);
  if (validationError) {
    throw new Error(validationError);
  }

  const form = new FormData();
  form.append('file', params.file);
  form.append('bucket', params.bucket);
  if (params.restaurantId) form.append('restaurantId', params.restaurantId);
  if (params.previousPath) form.append('previousPath', params.previousPath);

  const res = await fetch('/api/storage/upload', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      ...(params.idToken ? { Authorization: `Bearer ${params.idToken}` } : {}),
    },
    body: form,
  });

  const json = await parseJsonResponse<
    UploadedImageResult & {
      error?: string;
      missingEnvVars?: string[];
    }
  >(res, 'Image upload failed');

  if (!res.ok) {
    const missingNote = json.missingEnvVars?.length
      ? ` Missing env: ${json.missingEnvVars.join(', ')}`
      : '';
    throw new Error((json.error || 'Image upload failed') + missingNote);
  }
  return json;
}

export function uploadRestaurantLogo(
  file: File,
  restaurantId: string,
  idToken: string,
  previousPath?: string
): Promise<UploadedImageResult> {
  return uploadViaServer({
    file,
    bucket: SUPABASE_BUCKETS.RESTAURANT_LOGOS,
    idToken,
    restaurantId,
    previousPath,
  });
}

export function uploadRestaurantCover(
  file: File,
  restaurantId: string,
  idToken: string,
  previousPath?: string
): Promise<UploadedImageResult> {
  return uploadViaServer({
    file,
    bucket: SUPABASE_BUCKETS.RESTAURANT_COVERS,
    idToken,
    restaurantId,
    previousPath,
  });
}

export function uploadFoodImage(
  file: File,
  restaurantId: string,
  idToken: string,
  previousPath?: string
): Promise<UploadedImageResult> {
  return uploadViaServer({
    file,
    bucket: SUPABASE_BUCKETS.FOOD_IMAGES,
    idToken,
    restaurantId,
    previousPath,
  });
}

export function uploadPromotionImage(
  file: File,
  idToken: string,
  previousPath?: string
): Promise<UploadedImageResult> {
  return uploadViaServer({
    file,
    bucket: SUPABASE_BUCKETS.PROMOTION_IMAGES,
    idToken,
    previousPath,
  });
}

export function uploadPlatformAsset(
  file: File,
  idToken: string,
  previousPath?: string
): Promise<UploadedImageResult> {
  return uploadViaServer({
    file,
    bucket: SUPABASE_BUCKETS.PLATFORM_ASSETS,
    idToken,
    previousPath,
  });
}

export function uploadCustomerAvatar(
  file: File,
  idToken: string,
  previousPath?: string
): Promise<UploadedImageResult> {
  return uploadViaServer({
    file,
    bucket: SUPABASE_BUCKETS.CUSTOMER_AVATARS,
    idToken,
    previousPath,
  });
}

export function uploadGalleryImage(
  file: File,
  idToken: string,
  previousPath?: string
): Promise<UploadedImageResult> {
  return uploadViaServer({
    file,
    bucket: SUPABASE_BUCKETS.GALLERY_IMAGES,
    idToken,
    previousPath,
  });
}

export async function deleteStoredImage(
  bucket: SupabaseBucket,
  path: string,
  idToken: string,
  restaurantId?: string
): Promise<void> {
  const res = await fetch('/api/storage/delete', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify({ bucket, path, restaurantId }),
  });
  const json = await parseJsonResponse<{ error?: string }>(
    res,
    'Failed to delete image from Supabase Storage'
  );
  if (!res.ok) {
    throw new Error(json.error || 'Failed to delete image from Supabase Storage');
  }
}

export function getPublicImageUrl(bucket: SupabaseBucket, path: string): string {
  const client = getPublicClient();
  if (client) {
    const { data } = client.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }
  const baseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, '');
  if (!baseUrl) return '';
  return `${baseUrl}/storage/v1/object/public/${bucket}/${path}`;
}

export async function refreshSignedAvatarUrl(
  bucket: SupabaseBucket,
  path: string,
  idToken: string
): Promise<string> {
  const res = await fetch('/api/storage/signed-url', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    body: JSON.stringify({ bucket, path }),
  });
  const json = await parseJsonResponse<{ signedUrl?: string; error?: string }>(
    res,
    'Could not sign private avatar URL'
  );
  if (!res.ok || !json.signedUrl) {
    throw new Error(json.error || 'Could not sign private avatar URL');
  }
  return json.signedUrl;
}
