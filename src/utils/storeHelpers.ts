import type { CartItem } from '../types';

export const GUEST_CART_STORAGE_KEY = 'kisinia_guest_cart_v1';

const EXPIRED_AIDA_PREFIX = 'https://lh3.googleusercontent.com/aida/';

export function isExpiredAidaImageUrl(src: string | undefined | null): boolean {
  if (!src || typeof src !== 'string') return false;
  return src.trim().startsWith(EXPIRED_AIDA_PREFIX);
}

export function resolveDisplayImageUrl(
  src: string | undefined | null,
  hintText = ''
): { url: string; usedLocalFallback: boolean } {
  const trimmed = (src || '').trim();
  if (!trimmed) {
    return { url: '', usedLocalFallback: false };
  }
  if (!isExpiredAidaImageUrl(trimmed)) {
    return { url: trimmed, usedLocalFallback: false };
  }
  const lower = hintText.toLowerCase();
  if (
    lower.includes('snapper') ||
    lower.includes('pilau') ||
    lower.includes('seafood') ||
    lower.includes('biryani')
  ) {
    return { url: '/assets/kisinia/hero-feast.jpg', usedLocalFallback: true };
  }
  if (lower.includes('interior') || lower.includes('dining')) {
    return { url: '/assets/kisinia/dining-interior.jpg', usedLocalFallback: true };
  }
  if (lower.includes('terrace') || lower.includes('exterior') || lower.includes('courtyard')) {
    return { url: '/assets/kisinia/terrace-evening.jpg', usedLocalFallback: true };
  }
  return { url: '/assets/kisinia/special-platter.jpg', usedLocalFallback: true };
}

export function mergeVersionedRecords<
  T extends { id: string; createdAt?: string; updatedAt?: string }
>(...sources: T[][]): T[] {
  const map = new Map<string, T>();
  for (const list of sources) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!item || typeof item.id !== 'string' || !item.id) continue;
      const existing = map.get(item.id);
      if (!existing || String(item.updatedAt || '') >= String(existing.updatedAt || '')) {
        map.set(item.id, item);
      }
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
  );
}

export function isImagePathReferenced(
  imagePath: string | undefined | null,
  collections: {
    products?: Array<{ id?: string; imagePath?: string }>;
    promotions?: Array<{ id?: string; imagePath?: string }>;
    galleryPhotos?: Array<{ id?: string; imagePath?: string }>;
    categories?: Array<{ id?: string; imagePath?: string }>;
    settings?: object | null;
  },
  exclude?: { collection: 'products' | 'promotions' | 'galleryPhotos' | 'categories'; id: string }
): boolean {
  const target = (imagePath || '').trim();
  if (!target) return false;

  const checkList = (
    name: 'products' | 'promotions' | 'galleryPhotos' | 'categories',
    list?: Array<{ id?: string; imagePath?: string }>
  ): boolean => {
    if (!Array.isArray(list)) return false;
    for (const item of list) {
      if (!item || (exclude?.collection === name && item.id === exclude.id)) continue;
      if ((item.imagePath || '').trim() === target) {
        return true;
      }
    }
    return false;
  };

  if (checkList('products', collections.products)) return true;
  if (checkList('promotions', collections.promotions)) return true;
  if (checkList('galleryPhotos', collections.galleryPhotos)) return true;
  if (checkList('categories', collections.categories)) return true;

  const settings = collections.settings as Record<string, unknown> | null | undefined;
  if (settings && typeof settings === 'object') {
    const pathKeys = [
      'platformLogoPath',
      'heroBannerPath',
      'aboutImagePath',
      'aboutSecondaryImagePath',
      'aboutTertiaryImagePath',
      'contactImagePath',
    ];
    for (const key of pathKeys) {
      const val = settings[key];
      if (typeof val === 'string' && val.trim() === target) {
        return true;
      }
    }
  }

  return false;
}

export function readGuestCart(
  storage: Pick<Storage, 'getItem'> | null | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : null
): CartItem[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(GUEST_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.productId === 'string' &&
        typeof item.name === 'string' &&
        typeof item.basePrice === 'number' &&
        typeof item.quantity === 'number' &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

export function writeGuestCart(
  items: CartItem[],
  storage: Pick<Storage, 'setItem' | 'removeItem'> | null | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : null
): void {
  if (!storage) return;
  try {
    if (!items || items.length === 0) {
      storage.removeItem(GUEST_CART_STORAGE_KEY);
    } else {
      storage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota or private browsing restrictions
  }
}

export function mergeCartItems(primary: CartItem[], secondary: CartItem[]): CartItem[] {
  const result = primary.map((item) => ({ ...item }));
  const keyOf = (item: CartItem) =>
    `${item.productId}::${(item.selectedAddons || [])
      .map((a) => a.id)
      .sort()
      .join(',')}::${(item.specialInstructions || '').trim()}`;

  const indexByKey = new Map<string, number>();
  result.forEach((item, idx) => indexByKey.set(keyOf(item), idx));

  for (const extra of secondary) {
    const k = keyOf(extra);
    const existingIdx = indexByKey.get(k);
    if (existingIdx !== undefined) {
      result[existingIdx] = {
        ...result[existingIdx],
        quantity: result[existingIdx].quantity + extra.quantity,
      };
    } else {
      indexByKey.set(k, result.length);
      result.push({ ...extra });
    }
  }
  return result;
}

export function swapAdjacentSortOrder<T extends { id: string; sortOrder?: number }>(
  items: T[],
  index: number,
  direction: 'up' | 'down'
): [T, T] | null {
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || index >= items.length || targetIndex < 0 || targetIndex >= items.length) {
    return null;
  }

  // Assign deterministic 1-based positions based on current order, then swap the two items' positions
  const orderOf = (pos: number) => pos + 1;
  const itemA = { ...items[index], sortOrder: orderOf(targetIndex) };
  const itemB = { ...items[targetIndex], sortOrder: orderOf(index) };
  return [itemA, itemB];
}
