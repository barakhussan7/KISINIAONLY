import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  formatFirebaseAuthError,
  shouldFallbackToRedirectOnPopupBlocked,
  validateFirebaseClientConfig,
} from './firebaseAuthHelpers.ts';

test('firebase-applet-config.json contains required public Firebase web config', () => {
  const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
  const cfg = JSON.parse(raw) as Record<string, string>;
  const result = validateFirebaseClientConfig(cfg);
  assert.equal(result.valid, true);
  assert.deepEqual(result.missingFields, []);
  assert.equal(cfg.projectId, 'athletic-charmer-ckm1r');
  assert.equal(cfg.authDomain, 'athletic-charmer-ckm1r.firebaseapp.com');
});

test('validateFirebaseClientConfig reports missing required fields', () => {
  const result = validateFirebaseClientConfig({ projectId: 'athletic-charmer-ckm1r' });
  assert.equal(result.valid, false);
  assert.deepEqual(result.missingFields, ['appId', 'apiKey', 'authDomain']);
});

test('formatFirebaseAuthError returns clear actionable guidance for auth errors', () => {
  assert.match(
    formatFirebaseAuthError({ code: 'auth/unauthorized-domain' }, 'kisiniatz.vercel.app'),
    /kisiniatz\.vercel\.app/
  );
  assert.match(
    formatFirebaseAuthError({ code: 'auth/operation-not-allowed' }),
    /Email\/Password sign-in is not enabled/
  );
  assert.match(
    formatFirebaseAuthError({ code: 'auth/popup-blocked' }),
    /allow popups/i
  );
  assert.match(
    formatFirebaseAuthError({ code: 'auth/network-request-failed' }),
    /Network error/i
  );
  assert.equal(
    formatFirebaseAuthError({ code: 'auth/invalid-credential' }),
    'Invalid email or password.'
  );
});

test('shouldFallbackToRedirectOnPopupBlocked only redirects outside iframe on popup-blocked', () => {
  assert.equal(shouldFallbackToRedirectOnPopupBlocked({ code: 'auth/popup-blocked' }, false), true);
  assert.equal(shouldFallbackToRedirectOnPopupBlocked({ code: 'auth/popup-blocked' }, true), false);
  assert.equal(
    shouldFallbackToRedirectOnPopupBlocked({ code: 'auth/unauthorized-domain' }, false),
    false
  );
  assert.equal(
    shouldFallbackToRedirectOnPopupBlocked({ code: 'auth/popup-closed-by-user' }, false),
    false
  );
});
