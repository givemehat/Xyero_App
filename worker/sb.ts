export interface Bindings {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  ANTHROPIC_MODEL?: string;
  ALLOWED_ORIGINS?: string;
  MAINTENANCE_MODE?: string;
  BREVO_API_KEY?: string;
  BREVO_SENDER?: string;
}

export interface SbInit extends RequestInit {
  useServiceRole?: boolean;
  userToken?: string;
}

/** Query Supabase REST directly with zero heavy Node SDK overhead on the edge. */
export async function sbFetch(
  env: Bindings,
  path: string,
  init?: SbInit
): Promise<Response> {
  const base = env.SUPABASE_URL?.replace(/\/$/, '');
  if (!base) throw new Error('SUPABASE_URL is not configured');
  const apiKey =
    init?.useServiceRole && env.SUPABASE_SERVICE_ROLE_KEY
      ? env.SUPABASE_SERVICE_ROLE_KEY
      : env.SUPABASE_ANON_KEY;
  const auth = init?.userToken ? `Bearer ${init.userToken}` : `Bearer ${apiKey}`;
  const { useServiceRole: _useServiceRole, userToken: _userToken, headers, ...rest } = init ?? {};
  return fetch(`${base}${path}`, {
    signal: AbortSignal.timeout(8000),
    ...rest,
    headers: {
      apikey: apiKey,
      Authorization: auth,
      'Content-Type': 'application/json',
      ...(headers ?? {}),
    },
  });
}

interface JwtHeader {
  alg?: string;
  kid?: string;
  typ?: string;
}

interface JwtClaims {
  sub?: string;
  exp?: number;
  nbf?: number;
  iat?: number;
  iss?: string;
  aud?: string | string[];
  role?: string;
}

interface Jwk extends JsonWebKey {
  kid?: string;
}

interface JwksCache {
  keys: Map<string, Jwk>;
  fetchedAt: number;
}

let jwksCache: JwksCache | null = null;
const JWKS_TTL_MS = 10 * 60_000;

function base64UrlToBytes(value: string): Uint8Array {
  const pad = value.length % 4 === 0 ? '' : '='.repeat(4 - (value.length % 4));
  const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

async function loadJwks(base: string, force = false): Promise<Map<string, Jwk>> {
  if (!force && jwksCache && Date.now() - jwksCache.fetchedAt < JWKS_TTL_MS) {
    return jwksCache.keys;
  }
  const r = await fetch(`${base}/auth/v1/.well-known/jwks.json`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw new Error('JWKS unavailable');
  const data = (await r.json()) as { keys?: Jwk[] };
  const keys = new Map<string, Jwk>();
  for (const key of data.keys ?? []) {
    if (key.kid) keys.set(key.kid, key);
  }
  if (keys.size === 0) throw new Error('Empty JWKS');
  jwksCache = { keys, fetchedAt: Date.now() };
  return keys;
}

/**
 * Verify Supabase JWT locally against cached JWKS (RS256), checking signature,
 * expiry, issuer, audience and role. Fails closed on any error.
 */
export async function verifySupabaseJwt(
  env: Bindings,
  token: string
): Promise<string | null> {
  const base = env.SUPABASE_URL?.replace(/\/$/, '');
  if (!base) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[0]))) as JwtHeader;
    if (!header.kid || (header.alg !== 'ES256' && header.alg !== 'RS256')) return null;

    let keys = await loadJwks(base);
    let jwk = keys.get(header.kid);
    if (!jwk) {
      keys = await loadJwks(base, true);
      jwk = keys.get(header.kid);
    }
    if (!jwk) return null;

    const isEC = header.alg === 'ES256' && jwk.kty === 'EC';
    const isRSA = header.alg === 'RS256' && jwk.kty === 'RSA';
    if (!isEC && !isRSA) return null;

    const key = await crypto.subtle.importKey(
      'jwk',
      jwk,
      isEC
        ? { name: 'ECDSA', namedCurve: 'P-256' }
        : { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const valid = isEC
      ? await crypto.subtle.verify(
          { name: 'ECDSA', hash: 'SHA-256' },
          key,
          base64UrlToBytes(parts[2]) as unknown as BufferSource,
          signed
        )
      : await crypto.subtle.verify(
          'RSASSA-PKCS1-v1_5',
          key,
          base64UrlToBytes(parts[2]) as unknown as BufferSource,
          signed
        );
    if (!valid) return null;

    const claims = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[1]))) as JwtClaims;
    const now = Math.floor(Date.now() / 1000);
    if (typeof claims.exp !== 'number' || claims.exp <= now) return null;
    if (typeof claims.nbf === 'number' && claims.nbf > now) return null;
    if (claims.iss !== `${base}/auth/v1`) return null;
    const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!aud.includes('authenticated')) return null;
    if (claims.role !== 'authenticated' || typeof claims.sub !== 'string' || !claims.sub) return null;
    return claims.sub;
  } catch {
    return null;
  }
}

/** Verify Bearer JWT via cached JWKS and return the canonical user id. */
export async function requireUserId(
  env: Bindings,
  header: string | undefined
): Promise<{ userId: string; token: string } | null> {
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  const userId = await verifySupabaseJwt(env, token);
  return userId ? { userId, token } : null;
}

/** Allowlisted CORS origin resolution (never wildcard on write routes). */
export function resolveAllowedOrigin(env: Bindings, origin: string | undefined): string | null {
  if (!origin) return null;
  const defaults = ['http://localhost:3000', 'http://127.0.0.1:3000'];
  const configured = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowed = new Set([...defaults, ...configured]);
  return allowed.has(origin) ? origin : null;
}
