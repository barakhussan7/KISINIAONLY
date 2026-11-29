/**
 * Server-side Administrator Provisioning Script
 *
 * Administrators are never self-assigned from client code or Firestore signup forms.
 * This script documents and creates a server-verified `/admins/{uid}` document
 * using Application Default Credentials (requires User-owned Google Cloud IAM roles,
 * or run via Firebase Console on Starter Tier projects).
 *
 * Usage:
 *   npx tsx scripts/create-admin.ts <firebase-user-uid> <verified-email>
 */

import fs from 'node:fs';
import path from 'node:path';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

async function main() {
  const [, , uid, email] = process.argv;
  if (!uid || !email) {
    console.error('Usage: npx tsx scripts/create-admin.ts <uid> <email>');
    process.exit(1);
  }

  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
    projectId: string;
    firestoreDatabaseId?: string;
  };

  const app = initializeApp({ projectId: cfg.projectId });
  const db =
    cfg.firestoreDatabaseId && cfg.firestoreDatabaseId !== '(default)'
      ? getFirestore(app, cfg.firestoreDatabaseId)
      : getFirestore(app);

  await db.collection('admins').doc(uid).set({
    email: email.toLowerCase(),
    createdAt: FieldValue.serverTimestamp(),
  });

  await db.collection('users').doc(uid).set(
    {
      role: 'ADMIN',
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  console.log(`Provisioned admin access for ${email} (${uid})`);
}

main().catch((err) => {
  console.error('Admin provisioning failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
