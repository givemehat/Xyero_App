export interface Bindings {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  ANTHROPIC_MODEL?: string;
  ALLOWED_ORIGINS?: string;
  MAINTENANCE_MODE?: string;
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

/** Verify Bearer JWT via Supabase Auth and return the canonical user id. */
export async function requireUserId(
  env: Bindings,
  header: string | undefined
): Promise<{ userId: string; token: string } | null> {
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  try {
    const r = await sbFetch(env, '/auth/v1/user', { userToken: token });
    if (!r.ok) return null;
    const user = (await r.json()) as { id?: string };
    return user.id ? { userId: user.id, token } : null;
  } catch {
    return null;
  }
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
