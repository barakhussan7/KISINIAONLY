import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GUEST_CART_STORAGE_KEY,
  isExpiredAidaImageUrl,
  isImagePathReferenced,
  mergeCartItems,
  mergeVersionedRecords,
  readGuestCart,
  resolveDisplayImageUrl,
  swapAdjacentSortOrder,
  writeGuestCart,
} from './storeHelpers';
import type { CartItem } from '../types';

test('resolveDisplayImageUrl flags expired aida links and selects matching local assets', () => {
  assert.equal(
    isExpiredAidaImageUrl('https://lh3.googleusercontent.com/aida/AD-example-token'),
    true
  );
  assert.equal(
    isExpiredAidaImageUrl('https://fewoxdhaurtqkchpfhdr.supabase.co/storage/v1/object/public/food-images/a.jpg'),
    false
  );

  const seafood = resolveDisplayImageUrl(
    'https://lh3.googleusercontent.com/aida/AD-expired',
    'Grilled Red Snapper Platter'
  );
  assert.deepEqual(seafood, { url: '/assets/kisinia/hero-feast.jpg', usedLocalFallback: true });

  const interior = resolveDisplayImageUrl(
    'https://lh3.googleusercontent.com/aida/AD-expired',
    'Main Dining Room'
  );
  assert.deepEqual(interior, { url: '/assets/kisinia/dining-interior.jpg', usedLocalFallback: true });

  const supabaseImg = resolveDisplayImageUrl(
    'https://fewoxdhaurtqkchpfhdr.supabase.co/storage/v1/object/public/promotion-images/offer.webp',
    'Weekend Special'
  );
  assert.equal(supabaseImg.usedLocalFallback, false);
});

test('mergeVersionedRecords deduplicates across sources keeping newer updatedAt and sorting newest first', () => {
  const firestoreOrders = [
    { id: 'ord-1', createdAt: '2026-11-01T10:00:00Z', updatedAt: '2026-11-01T10:05:00Z', status: 'PENDING' },
    { id: 'ord-2', createdAt: '2026-11-02T10:00:00Z', updatedAt: '2026-11-02T10:00:00Z', status: 'PENDING' },
  ];
  const customerServerOrders = [
    { id: 'ord-1', createdAt: '2026-11-01T10:00:00Z', updatedAt: '2026-11-01T10:20:00Z', status: 'ACCEPTED' },
    { id: 'ord-3', createdAt: '2026-11-03T12:00:00Z', updatedAt: '2026-11-03T12:00:00Z', status: 'PREPARING' },
  ];

  const merged = mergeVersionedRecords(firestoreOrders, customerServerOrders);
  assert.equal(merged.length, 3);
  assert.deepEqual(merged.map((o) => o.id), ['ord-3', 'ord-2', 'ord-1']);
  assert.equal(merged.find((o) => o.id === 'ord-1')?.status, 'ACCEPTED');
});

test('isImagePathReferenced protects shared Supabase Storage files across collections and settings', () => {
  const collections = {
    products: [{ id: 'dish-1', imagePath: 'kisinia/shared.jpg' }],
    promotions: [
      { id: 'promo-1', imagePath: 'offers/banner-a.jpg' },
      { id: 'promo-2', imagePath: 'offers/banner-a.jpg' },
    ],
    galleryPhotos: [{ id: 'gal-1', imagePath: 'gallery/terrace.jpg' }],
    settings: { heroBannerPath: 'hero/main.jpg' },
  };

  assert.equal(
    isImagePathReferenced('offers/banner-a.jpg', collections, {
      collection: 'promotions',
      id: 'promo-1',
    }),
    true
  );

  assert.equal(
    isImagePathReferenced('gallery/terrace.jpg', collections, {
      collection: 'galleryPhotos',
      id: 'gal-1',
    }),
    false
  );

  assert.equal(isImagePathReferenced('hero/main.jpg', collections), true);
});

test('readGuestCart, writeGuestCart, and mergeCartItems persist and merge cart items cleanly', () => {
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
    removeItem: (k: string) => {
      mem.delete(k);
    },
  };

  const guestItem: CartItem = {
    id: 'c1',
    productId: 'prod-kisinia',
    restaurantId: 'kisinia',
    name: 'Kisinia Feast',
    image: '/assets/kisinia/hero-feast.jpg',
    basePrice: 55000,
    selectedAddons: [{ id: 'a1', name: 'Pilipili', price: 2000 }],
    specialInstructions: 'Less salt',
    quantity: 1,
  };

  writeGuestCart([guestItem], mockStorage);
  assert.ok(mem.get(GUEST_CART_STORAGE_KEY));

  const restored = readGuestCart(mockStorage);
  assert.equal(restored.length, 1);
  assert.equal(restored[0].productId, 'prod-kisinia');

  const merged = mergeCartItems(
    [{ ...guestItem, id: 'c0', quantity: 2 }],
    [
      guestItem,
      {
        ...guestItem,
        id: 'c2',
        productId: 'prod-chai',
        name: 'Spiced Chai',
        selectedAddons: [],
        specialInstructions: '',
        quantity: 3,
      },
    ]
  );
  assert.equal(merged.length, 2);
  assert.equal(merged[0].quantity, 3);
  assert.equal(merged[1].quantity, 3);

  writeGuestCart([], mockStorage);
  assert.deepEqual(readGuestCart(mockStorage), []);
});

test('swapAdjacentSortOrder assigns deterministic swapped sortOrder positions', () => {
  const items = [
    { id: 'p1', sortOrder: 1 },
    { id: 'p2', sortOrder: 1 }, // Legacy duplicate sortOrder
    { id: 'p3', sortOrder: 2 },
  ];

  const swappedDown = swapAdjacentSortOrder(items, 0, 'down');
  assert.ok(swappedDown);
  assert.equal(swappedDown[0].id, 'p1');
  assert.equal(swappedDown[0].sortOrder, 2);
  assert.equal(swappedDown[1].id, 'p2');
  assert.equal(swappedDown[1].sortOrder, 1);

  assert.equal(swapAdjacentSortOrder(items, 0, 'up'), null);
  assert.equal(swapAdjacentSortOrder(items, 2, 'down'), null);
});
