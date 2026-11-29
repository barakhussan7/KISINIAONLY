import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STAFF_SESSION_COOKIE_NAME,
  buildStaffSessionCookie,
  clearStaffSessionCookie,
  isSafeCookieMutationRequest,
  normalizeVercelApiUrl,
  parseCookies,
} from './vercelHelpers.ts';

test('normalizeVercelApiUrl reconstructs rewritten Vercel API paths and preserves query params', () => {
  assert.equal(
    normalizeVercelApiUrl('/api/index?__kisinia_path=health', { __kisinia_path: 'health' }),
    '/api/health'
  );
  assert.equal(
    normalizeVercelApiUrl('/api/index?__kisinia_path=reservations/availability&date=2026-11-30', {
      __kisinia_path: 'reservations/availability',
      date: '2026-11-30',
    }),
    '/api/reservations/availability?date=2026-11-30'
  );
  assert.equal(normalizeVercelApiUrl('/api/staff/login'), '/api/staff/login');
  assert.equal(normalizeVercelApiUrl('/api/index'), '/api/health');
});

test('parseCookies parses encoded cookie headers cleanly', () => {
  const cookies = parseCookies(
    `theme=dark; ${STAFF_SESSION_COOKIE_NAME}=kisinia_staff.abc%3D.def; extra=1`
  );
  assert.equal(cookies.theme, 'dark');
  assert.equal(cookies[STAFF_SESSION_COOKIE_NAME], 'kisinia_staff.abc=.def');
  assert.equal(cookies.extra, '1');
});

test('buildStaffSessionCookie and clearStaffSessionCookie emit expected attributes', () => {
  const httpsCookie = buildStaffSessionCookie('kisinia_staff.token.sig', 3600, { isHttps: true });
  assert.match(httpsCookie, /HttpOnly/);
  assert.match(httpsCookie, /Secure/);
  assert.match(httpsCookie, /SameSite=None/);
  assert.match(httpsCookie, /Partitioned/);
  assert.match(httpsCookie, /Max-Age=3600/);

  const httpCookie = buildStaffSessionCookie('kisinia_staff.token.sig', 3600, { isHttps: false });
  assert.match(httpCookie, /HttpOnly/);
  assert.match(httpCookie, /SameSite=Lax/);
  assert.doesNotMatch(httpCookie, /Secure/);

  const cleared = clearStaffSessionCookie({ isHttps: true });
  assert.match(cleared, /Max-Age=0/);
});

test('isSafeCookieMutationRequest validates Origin host or explicit X-Requested-With header', () => {
  assert.equal(
    isSafeCookieMutationRequest({
      method: 'GET',
      origin: 'https://evil.example',
      host: 'kisinia.vercel.app',
    }),
    true
  );

  assert.equal(
    isSafeCookieMutationRequest({
      method: 'POST',
      origin: 'https://kisinia.vercel.app',
      host: 'kisinia.vercel.app',
    }),
    true
  );

  assert.equal(
    isSafeCookieMutationRequest({
      method: 'POST',
      origin: 'https://evil.example',
      forwardedHost: 'kisinia.vercel.app',
      requestedWith: 'XMLHttpRequest',
    }),
    false
  );

  assert.equal(
    isSafeCookieMutationRequest({
      method: 'POST',
      host: 'localhost:3000',
      requestedWith: 'XMLHttpRequest',
    }),
    true
  );

  assert.equal(
    isSafeCookieMutationRequest({
      method: 'DELETE',
      host: 'kisinia.vercel.app',
    }),
    false
  );
});

test('jwks-rsa resolves CommonJS-compatible jose and firebase-admin loads without ERR_REQUIRE_ESM', async () => {
  const { createRequire } = await import('node:module');
  const path = await import('node:path');
  const req = createRequire(import.meta.url);
  const jwksDir = path.dirname(req.resolve('jwks-rsa/package.json'));
  const josePkg = req(req.resolve('jose/package.json', { paths: [jwksDir] })) as {
    version: string;
    main?: string;
    exports?: { '.'?: { require?: string } };
  };
  assert.ok(josePkg.exports?.['.']?.require, 'Expected jose to provide a CommonJS require export');
  const jwksClientFactory = req('jwks-rsa');
  assert.equal(typeof jwksClientFactory, 'function');
  const adminApp = req('firebase-admin/app');
  const adminAuth = req('firebase-admin/auth');
  assert.equal(typeof adminApp.initializeApp, 'function');
  assert.equal(typeof adminAuth.getAuth, 'function');
});

test('getFirebaseConfig returns valid project config cleanly', async () => {
  const { getFirebaseConfig } = await import('./firestoreRest.ts');
  const cfg = getFirebaseConfig();
  assert.equal(typeof cfg.projectId, 'string');
  assert.ok(cfg.projectId.length > 0);
});
