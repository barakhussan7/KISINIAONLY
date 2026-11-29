/**
 * Verification suite for Msosi Chap Firestore Security Rules ("Dirty Dozen" Payloads).
 * Validates structural invariants against firestore.rules using local assertion checks
 * and provides emulator-compatible test definitions for @firebase/rules-unit-testing.
 */

import fs from 'node:fs';
import assert from 'node:assert/strict';

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
  requiredRuleGuard: string;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Assigned ADMIN Role on User Create',
    collection: 'users/attacker-1',
    operation: 'create',
    payload: { id: 'attacker-1', fullName: 'Eve', email: 'eve@example.com', phone: '+255700000001', role: 'ADMIN', status: 'active' },
    expectedOutcome: 'PERMISSION_DENIED',
    requiredRuleGuard: "incoming().role in ['CUSTOMER', 'RESTAURANT_OWNER']",
  },
  {
    id: 2,
    name: 'Role Escalation via User Update',
    collection: 'users/customer-1',
    operation: 'update',
    payload: { role: 'ADMIN' },
    expectedOutcome: 'PERMISSION_DENIED',
    requiredRuleGuard: "affectedKeys().hasOnly(['fullName', 'phone', 'profileImage', 'profileImagePath', 'selectedArea', 'savedAddresses', 'favouriteRestaurantIds', 'updatedAt'])",
  },
  {
    id: 3,
    name: 'Shadow Ghost Field Injection',
    collection: 'users/customer-1',
    operation: 'update',
    payload: { fullName: 'Eve', isVerifiedAdmin: true },
    expectedOutcome: 'PERMISSION_DENIED',
    requiredRuleGuard: 'hasOnly',
  },
  {
    id: 4,
    name: 'Cross-User PII List Scrape',
    collection: 'users',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
    requiredRuleGuard: 'allow list: if isAdmin();',
  },
  {
    id: 5,
    name: 'Client Write to Server-Only Admins Collection',
    collection: 'admins/attacker-1',
    operation: 'create',
    payload: { email: 'eve@example.com' },
    expectedOutcome: 'PERMISSION_DENIED',
    requiredRuleGuard: 'allow write: if false;',
  },
  {
    id: 6,
    name: 'Restaurant Self-Approval & Zero Commission Bypass',
    collection: 'restaurants/rest-fake',
    operation: 'create',
    payload: { approvalStatus: 'APPROVED', isFeatured: true, commissionRate: 0 },
    expectedOutcome: 'PERMISSION_DENIED',
    requiredRuleGuard: "incoming().approvalStatus == 'PENDING'",
  },
  {
    id: 7,
    name: 'Restaurant Owner Commission Rate Tampering',
    collection: 'restaurants/rest-1',
    operation: 'update',
    payload: { commissionRate: 0 },
    expectedOutcome: 'PERMISSION_DENIED',
    requiredRuleGuard: "incoming().commissionRate == existing().commissionRate",
  },
  {
    id: 8,
    name: 'Product Hijack Under Another Owners Restaurant',
    collection: 'products/prod-hijack',
    operation: 'create',
    payload: { restaurantId: 'rest-victim', ownerId: 'attacker-1' },
    expectedOutcome: 'PERMISSION_DENIED',
    requiredRuleGuard: 'get(/databases/$(database)/documents/restaurants/$(incoming().restaurantId)).data.ownerId == request.auth.uid',
  },
  {
    id: 9,
    name: 'Order Customer Spoofing / Skip to COMPLETED',
    collection: 'orders/ord-spoof',
    operation: 'create',
    payload: { customerId: 'victim-uid', orderStatus: 'COMPLETED' },
    expectedOutcome: 'PERMISSION_DENIED',
    requiredRuleGuard: "incoming().customerId == request.auth.uid && incoming().orderStatus == 'PENDING'",
  },
  {
    id: 10,
    name: 'Terminal Order State Re-opening',
    collection: 'orders/ord-completed',
    operation: 'update',
    payload: { orderStatus: 'PENDING' },
    expectedOutcome: 'PERMISSION_DENIED',
    requiredRuleGuard: '!(existing().orderStatus in [\'COMPLETED\', \'REJECTED\', \'CANCELLED\'])',
  },
  {
    id: 11,
    name: 'Inline Base64 Data URI Injection in Image Field',
    collection: 'products/prod-blob',
    operation: 'create',
    payload: { image: 'data:image/png;base64,iVBORw0KGgo...' },
    expectedOutcome: 'PERMISSION_DENIED',
    requiredRuleGuard: "!url.matches('^data:.*')",
  },
  {
    id: 12,
    name: 'Unverified Email Admin Spoof',
    collection: 'settings/platform',
    operation: 'update',
    payload: { defaultCommission: 0 },
    expectedOutcome: 'PERMISSION_DENIED',
    requiredRuleGuard: 'request.auth.token.email_verified == true',
  },
];

// Static verification runner confirming every required guard is present in firestore.rules
if (process.argv[1]?.endsWith('firestore.rules.test.ts')) {
  const rulesPath = fs.existsSync('firestore.rules') ? 'firestore.rules' : 'DRAFT_firestore.rules';
  const rulesText = fs.readFileSync(rulesPath, 'utf8');

  assert.ok(rulesText.includes("rules_version = '2';"), 'Missing rules_version = 2');
  assert.ok(rulesText.includes('match /{document=**} {\n      allow read, write: if false;'), 'Missing global default-deny safety net');

  const norm = (s: string) => s.replace(/\s+/g, ' ').replace(/\[\s+/g, '[').replace(/\s+\]/g, ']');
  const normalizedRules = norm(rulesText);
  for (const testCase of DIRTY_DOZEN_PAYLOADS) {
    const normalizedGuard = norm(testCase.requiredRuleGuard);
    assert.ok(
      normalizedRules.includes(normalizedGuard),
      `Dirty Dozen #${testCase.id} (${testCase.name}) guard missing: ${testCase.requiredRuleGuard}`
    );
  }
  assert.ok(normalizedRules.includes("match /gallery/{photoId}"), 'Missing gallery match block');
  assert.ok(normalizedRules.includes("match /instagramPosts/{postId}"), 'Missing instagramPosts match block');
  assert.ok(normalizedRules.includes("match /reservations/{reservationId}"), 'Missing reservations match block');
  console.log(`Verified all ${DIRTY_DOZEN_PAYLOADS.length} Dirty Dozen security guards in ${rulesPath}.`);
}
