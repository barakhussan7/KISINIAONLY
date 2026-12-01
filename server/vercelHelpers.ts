export const STAFF_SESSION_COOKIE_NAME = 'kisinia_staff_session';

export function normalizeVercelApiUrl(
  reqUrl: string | undefined,
  query?: Record<string, unknown>
): string {
  const raw = (reqUrl || '/api/health').trim() || '/api/health';
  const qIdx = raw.indexOf('?');
  const pathname = qIdx >= 0 ? raw.slice(0, qIdx) : raw;
  const search = qIdx >= 0 ? raw.slice(qIdx + 1) : '';

  const params = new URLSearchParams(search);
  const rewrittenPath =
    (typeof query?.__kisinia_path === 'string' && query.__kisinia_path) ||
    params.get('__kisinia_path') ||
    '';

  params.delete('__kisinia_path');
  const cleanQuery = params.toString();

  let targetPath = pathname;
  if (pathname === '/api/index' || pathname === '/api' || pathname === '/') {
    if (rewrittenPath) {
      const cleaned = rewrittenPath.replace(/^\/+/, '').replace(/^api\/+/, '');
      targetPath = `/api/${cleaned}`;
    } else if (pathname === '/api/index') {
      targetPath = '/api/health';
    }
  } else if (!pathname.startsWith('/api/')) {
    targetPath = `/api/${pathname.replace(/^\/+/, '')}`;
  }

  return cleanQuery ? `${targetPath}?${cleanQuery}` : targetPath;
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = pair.slice(0, eqIdx).trim();
    const rawVal = pair.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export function buildStaffSessionCookie(
  token: string,
  maxAgeSeconds = 60 * 60 * 24 * 7,
  options: { isHttps?: boolean } = {}
): string {
  const encoded = encodeURIComponent(token);
  const isHttps = options.isHttps ?? true;
  if (isHttps) {
    return `${STAFF_SESSION_COOKIE_NAME}=${encoded}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSeconds}`;
  }
  return `${STAFF_SESSION_COOKIE_NAME}=${encoded}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

export function clearStaffSessionCookie(options: { isHttps?: boolean } = {}): string {
  const isHttps = options.isHttps ?? true;
  if (isHttps) {
    return `${STAFF_SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`;
  }
  return `${STAFF_SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

function normalizeHost(rawOriginOrHost: string | undefined): string {
  if (!rawOriginOrHost) return '';
  const trimmed = rawOriginOrHost.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return new URL(trimmed).host.toLowerCase();
    }
  } catch {
    return '';
  }
  return trimmed.split(',')[0].trim().toLowerCase();
}

export function isSafeCookieMutationRequest(params: {
  method: string;
  origin?: string;
  host?: string;
  forwardedHost?: string;
  requestedWith?: string;
}): boolean {
  const upperMethod = params.method.toUpperCase();
  if (upperMethod === 'GET' || upperMethod === 'HEAD' || upperMethod === 'OPTIONS') {
    return true;
  }

  const reqWith = (params.requestedWith || '').trim();
  const originHost = normalizeHost(params.origin);
  const expectedHost = normalizeHost(params.forwardedHost) || normalizeHost(params.host);

  if (originHost && expectedHost) {
    return originHost === expectedHost;
  }

  return reqWith.length > 0;
}
