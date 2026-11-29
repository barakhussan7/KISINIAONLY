import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

let cachedConfig: FirebaseAppletConfig | null = null;

export function getFirebaseConfig(): FirebaseAppletConfig {
  if (cachedConfig) return cachedConfig;
  const cwdPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  let configPath = cwdPath;
  if (!fs.existsSync(configPath)) {
    if (typeof import.meta !== 'undefined' && typeof import.meta.url === 'string' && import.meta.url) {
      configPath = fileURLToPath(new URL('../firebase-applet-config.json', import.meta.url));
    } else if (typeof __dirname === 'string') {
      configPath = path.resolve(__dirname, '../firebase-applet-config.json');
    }
  }
  const raw = fs.readFileSync(configPath, 'utf8');
  cachedConfig = JSON.parse(raw) as FirebaseAppletConfig;
  return cachedConfig;
}

function getFirestoreBaseUrl(): string {
  const cfg = getFirebaseConfig();
  const dbId = cfg.firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${dbId}/documents`;
}

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { timestampValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

export function fromFirestoreValue(val: FirestoreValue | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((v) => fromFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    const fields = val.mapValue.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

export function toFirestoreValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (val instanceof Date) return { timestampValue: val.toISOString() };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function decodeFirestoreDoc(docJson: { fields?: Record<string, FirestoreValue> }): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(docJson.fields || {})) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

export async function getFirestoreDoc(
  docPath: string,
  idToken?: string
): Promise<Record<string, unknown> | null> {
  const url = `${getFirestoreBaseUrl()}/${docPath.replace(/^\/+/, '')}`;
  const headers: Record<string, string> = {};
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }
  const res = await fetch(url, { headers });
  if (res.status === 404) return null;
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Firestore read failed (${res.status}): ${text}`);
  }
  const json = (await res.json()) as { fields?: Record<string, FirestoreValue> };
  return decodeFirestoreDoc(json);
}

export async function commitFirestoreWrites(
  writes: Array<{
    docPath: string;
    data: Record<string, unknown>;
    serverTimestampFields?: string[];
    updateMaskFields?: string[];
    existsPrecondition?: boolean;
  }>,
  idToken: string
): Promise<void> {
  const cfg = getFirebaseConfig();
  const dbId = cfg.firestoreDatabaseId || '(default)';
  const commitUrl = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${dbId}/documents:commit`;
  const docPrefix = `projects/${cfg.projectId}/databases/${dbId}/documents`;

  const formattedWrites = writes.map((w) => {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(w.data)) {
      if (v !== undefined && !(w.serverTimestampFields || []).includes(k)) {
        fields[k] = toFirestoreValue(v);
      }
    }

    const writeObj: Record<string, unknown> = {
      update: {
        name: `${docPrefix}/${w.docPath.replace(/^\/+/, '')}`,
        fields,
      },
    };

    if (w.updateMaskFields && w.updateMaskFields.length > 0) {
      writeObj.updateMask = { fieldPaths: w.updateMaskFields };
    }

    if (typeof w.existsPrecondition === 'boolean') {
      writeObj.currentDocument = { exists: w.existsPrecondition };
    }

    if (w.serverTimestampFields && w.serverTimestampFields.length > 0) {
      writeObj.updateTransforms = w.serverTimestampFields.map((fieldPath) => ({
        fieldPath,
        setToServerValue: 'REQUEST_TIME',
      }));
    }

    return writeObj;
  });

  const res = await fetch(commitUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ writes: formattedWrites }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Firestore commit failed (${res.status}): ${text}`);
  }
}

export async function commitFirestoreDeletes(docPaths: string[], idToken: string): Promise<void> {
  const cfg = getFirebaseConfig();
  const dbId = cfg.firestoreDatabaseId || '(default)';
  const commitUrl = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${dbId}/documents:commit`;
  const docPrefix = `projects/${cfg.projectId}/databases/${dbId}/documents`;

  const writes = docPaths.map((p) => ({
    delete: `${docPrefix}/${p.replace(/^\/+/, '')}`,
  }));

  const res = await fetch(commitUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ writes }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Firestore delete commit failed (${res.status}): ${text}`);
  }
}
