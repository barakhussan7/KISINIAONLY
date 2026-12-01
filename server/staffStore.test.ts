import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STAFF_TOKEN_TTL_SECONDS,
  applyStoreRecordsToState,
  buildStaffToken,
  constantTimeMatchHex,
  constantTimeMatchString,
  extractStoreRowsFromSnapshot,
  hashPassword,
  mergeSeedBundleIntoSnapshot,
  parseAndVerifyTokenSignature,
} from './staffStore.ts';

test('hashPassword and timing-safe matchers verify matching and reject wrong passwords', () => {
  const salt = '0123456789abcdef0123456789abcdef';
  const digest = hashPassword('2026', salt);
  const digestSame = hashPassword('2026', salt);
  const digestWrong = hashPassword('wrong', salt);

  assert.equal(constantTimeMatchHex(digest, digestSame), true);
  assert.equal(constantTimeMatchHex(digest, digestWrong), false);
  assert.equal(constantTimeMatchString('admin', 'admin'), true);
  assert.equal(constantTimeMatchString('admin', 'Admin'), false);
});

test('buildStaffToken and parseAndVerifyTokenSignature validate signatures, expiration, and secrets', () => {
  const secretA = 'test-session-secret-a-0123456789';
  const secretB = 'test-session-secret-b-9876543210';
  const now = 1_700_000_000;

  const token = buildStaffToken({ username: 'admin', tokenVersion: 3 }, secretA, now);
  const valid = parseAndVerifyTokenSignature(token, secretA, now + 60);
  assert.ok(valid);
  assert.equal(valid.username, 'admin');
  assert.equal(valid.ver, 3);

  const wrongSecret = parseAndVerifyTokenSignature(token, secretB, now + 60);
  assert.equal(wrongSecret, null);

  const stillValidAfterOneDay = parseAndVerifyTokenSignature(token, secretA, now + 60 * 60 * 25);
  assert.ok(stillValidAfterOneDay);

  const expired = parseAndVerifyTokenSignature(token, secretA, now + STAFF_TOKEN_TTL_SECONDS + 60);
  assert.equal(expired, null);

  const [prefix, encodedPayload, sig] = token.split('.');
  const tamperedPayload = Buffer.from(
    JSON.stringify({ sub: 'kisinia-staff', username: 'hacker', ver: 3, jti: '1', iat: now, exp: now + 9999 }),
    'utf8'
  ).toString('base64url');
  const tampered = `${prefix}.${tamperedPayload}.${sig}`;
  assert.equal(parseAndVerifyTokenSignature(tampered, secretA, now + 60), null);
  assert.ok(encodedPayload);
});

test('applyStoreRecordsToState and extractStoreRowsFromSnapshot round-trip items and soft-deleted IDs', () => {
  const rows = [
    { collection: 'meta', id: 'seeded', data: { seeded: true }, deleted: false },
    { collection: 'settings', id: 'platform', data: { platformName: 'Kisinia Custom', isOpen: true }, deleted: false },
    { collection: 'products', id: 'prod-1', data: { name: 'Kisinia Platter', price: 45000 }, deleted: false },
    { collection: 'products', id: 'prod-old', data: {}, deleted: true },
    { collection: 'gallery', id: 'gal-1', data: { title: 'Terrace' }, deleted: false },
    { collection: 'instagramPosts', id: 'ig-1', data: { url: 'https://instagram.com/p/123', title: 'Reel' }, deleted: false },
  ];

  const state = applyStoreRecordsToState(rows);
  assert.equal(state.seeded, true);
  assert.equal(state.settings?.platformName, 'Kisinia Custom');
  assert.equal(state.products['prod-1']?.name, 'Kisinia Platter');
  assert.deepEqual(state.deletedProductIds, ['prod-old']);
  assert.equal(state.gallery['gal-1']?.title, 'Terrace');
  assert.equal(state.instagramPosts['ig-1']?.title, 'Reel');

  const reExtracted = extractStoreRowsFromSnapshot(state);
  const reHydrated = applyStoreRecordsToState(reExtracted);
  assert.equal(reHydrated.seeded, true);
  assert.equal(reHydrated.settings?.platformName, 'Kisinia Custom');
  assert.equal(reHydrated.products['prod-1']?.price, 45000);
  assert.deepEqual(reHydrated.deletedProductIds, ['prod-old']);
});

test('isProductionRuntime detects Vercel and production environments accurately', async () => {
  const { isProductionRuntime, getPublicKisiniaState } = await import('./staffStore.ts');
  const { getSupabaseUrlDiagnostics, normalizeSupabaseUrl } = await import('./storage.ts');

  assert.equal(isProductionRuntime({ VERCEL: '1' } as NodeJS.ProcessEnv), true);
  assert.equal(isProductionRuntime({ NODE_ENV: 'production' } as NodeJS.ProcessEnv), true);
  assert.equal(isProductionRuntime({ NODE_ENV: 'development' } as NodeJS.ProcessEnv), false);

  assert.equal(
    normalizeSupabaseUrl('https://supabase.com/dashboard/project/abcdefghij12345'),
    'https://abcdefghij12345.supabase.co'
  );

  const prevVercel = process.env.VERCEL;
  const prevUrl = process.env.SUPABASE_URL;
  const prevViteUrl = process.env.VITE_SUPABASE_URL;
  const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    process.env.VERCEL = '1';
    delete process.env.SUPABASE_URL;
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    await assert.rejects(
      () => getPublicKisiniaState(),
      /local JSON fallback is disabled/i
    );

    process.env.SUPABASE_URL = 'https://projA.supabase.co';
    process.env.VITE_SUPABASE_URL = 'https://projB.supabase.co';
    const mismatchDiag = getSupabaseUrlDiagnostics();
    assert.equal(mismatchDiag.urlMismatch, true);
    assert.equal(mismatchDiag.supabaseHost, 'proja.supabase.co');
    assert.equal(mismatchDiag.viteSupabaseHost, 'projb.supabase.co');

    process.env.VITE_SUPABASE_URL = 'https://projA.supabase.co';
    const matchedDiag = getSupabaseUrlDiagnostics();
    assert.equal(matchedDiag.urlMismatch, false);
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
    if (prevUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = prevUrl;
    if (prevViteUrl === undefined) delete process.env.VITE_SUPABASE_URL;
    else process.env.VITE_SUPABASE_URL = prevViteUrl;
    if (prevKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
  }
});

test('mergeSeedBundleIntoSnapshot preserves customized and deleted records when overwriteExisting is false', () => {
  const existing = applyStoreRecordsToState([
    { collection: 'meta', id: 'seeded', data: { seeded: true }, deleted: false },
    { collection: 'settings', id: 'platform', data: { platformName: 'My Custom Kisinia' }, deleted: false },
    { collection: 'products', id: 'prod-1', data: { id: 'prod-1', name: 'Edited Dish', price: 99000 }, deleted: false },
    { collection: 'products', id: 'prod-deleted', data: {}, deleted: true },
  ]);

  const merged = mergeSeedBundleIntoSnapshot(
    existing,
    {
      settings: { platformName: 'Starter Default' },
      categories: [{ id: 'cat-1', name: 'Platters' }],
      products: [
        { id: 'prod-1', name: 'Starter Dish', price: 10000 },
        { id: 'prod-deleted', name: 'Deleted Starter Dish', price: 12000 },
        { id: 'prod-missing', name: 'New Starter Dish', price: 15000 },
      ],
      promotions: [{ id: 'promo-1', title: 'Offer' }],
      galleryPhotos: [{ id: 'gal-1', title: 'Terrace' }],
      instagramPosts: [],
    },
    { overwriteExisting: false, nowIso: '2026-12-01T00:00:00.000Z' }
  );

  assert.equal(merged.settings?.platformName, 'My Custom Kisinia');
  assert.equal(merged.products['prod-1']?.name, 'Edited Dish');
  assert.equal(merged.products['prod-deleted'], undefined);
  assert.ok(merged.deletedProductIds.includes('prod-deleted'));
  assert.equal(merged.products['prod-missing']?.name, 'New Starter Dish');
  assert.equal(merged.promotions['promo-1']?.title, 'Offer');
});

