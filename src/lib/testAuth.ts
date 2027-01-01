import type { ConsentRecord } from '../types';

export type AccountRole = 'member' | 'admin';

export interface TestAccount {
  id: string;
  name: string;
  username: string;
  email: string;
  password: string;
  role?: AccountRole;
  createdAt: number;
  consent?: ConsentRecord;
}

const ACCOUNTS_KEY = 'xyero_test_accounts_v1';
const SESSION_KEY = 'xyero_test_session_v1';

export const DEFAULT_TEST_ACCOUNT: TestAccount = {
  id: 'test-builder-1',
  name: 'Aarav Mehta',
  username: 'aarav_builds',
  email: 'test@xyero.space',
  password: 'xyero123',
  role: 'member',
  createdAt: Date.parse('2027-01-01T00:00:00Z'),
};

export const DEFAULT_ADMIN_ACCOUNT: TestAccount = {
  id: 'test-admin-1',
  name: 'XYERO Admin',
  username: 'xyero_ops',
  email: 'admin@xyero.space',
  password: 'admin123',
  role: 'admin',
  createdAt: Date.parse('2027-01-01T00:00:00Z'),
};

export function isAdminAccount(account: TestAccount | null | undefined): boolean {
  return account?.role === 'admin';
}

export function toUsernameHandle(nameOrEmail: string): string {
  return (
    nameOrEmail
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 20) || 'builder'
  );
}

export function loadTestAccounts(): TestAccount[] {
  const defaults = [DEFAULT_TEST_ACCOUNT, DEFAULT_ADMIN_ACCOUNT];
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as TestAccount[];
    if (!Array.isArray(parsed) || parsed.length === 0) return defaults;
    const merged = [...parsed];
    for (const def of defaults) {
      if (!merged.some((a) => a.email.toLowerCase() === def.email)) {
        merged.unshift(def);
      }
    }
    return merged;
  } catch {
    return defaults;
  }
}

function saveTestAccounts(accounts: TestAccount[]) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore storage quota failures
  }
}

export function loadTestSession(): TestAccount | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TestAccount;
    return parsed?.email ? { ...parsed, role: parsed.role ?? 'member' } : null;
  } catch {
    return null;
  }
}

export function saveTestSession(account: TestAccount | null) {
  try {
    if (!account) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(account));
  } catch {
    // ignore storage quota failures
  }
}

export function signInTestAccount(
  email: string,
  password: string
): { account?: TestAccount; error?: string } {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return { error: 'Enter your email address.' };
  if (!password) return { error: 'Enter your password.' };

  const accounts = loadTestAccounts();
  const match = accounts.find((a) => a.email.toLowerCase() === cleanEmail);
  if (!match) {
    return {
      error: `No test account found for ${cleanEmail}. Use test@xyero.space / xyero123 or sign up.`,
    };
  }
  if (match.password !== password) {
    return { error: 'Incorrect password. For the demo account use xyero123.' };
  }
  const normalized: TestAccount = { ...match, role: match.role ?? 'member' };
  saveTestSession(normalized);
  return { account: normalized };
}

export function signInAdminAccount(
  email: string,
  password: string
): { account?: TestAccount; error?: string } {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return { error: 'Enter an administrator email.' };
  if (!password) return { error: 'Enter the administrator password.' };

  const accounts = loadTestAccounts();
  const match = accounts.find((a) => a.email.toLowerCase() === cleanEmail);
  if (!match) {
    return { error: 'Administrator account not found. Use admin@xyero.space / admin123.' };
  }
  if (match.password !== password) {
    return { error: 'Incorrect administrator password.' };
  }
  if (match.role !== 'admin') {
    return { error: 'Access denied. This account has member privileges, not admin access.' };
  }
  saveTestSession(match);
  return { account: match };
}

export function signUpTestAccount(payload: {
  name: string;
  email: string;
  password: string;
  consent: ConsentRecord;
}): { account?: TestAccount; error?: string } {
  const cleanName = payload.name.trim();
  const cleanEmail = payload.email.trim().toLowerCase();
  if (cleanName.length < 2) return { error: 'Enter your full name (at least 2 characters).' };
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { error: 'Enter a valid email address.' };
  }
  if (payload.password.length < 6) {
    return { error: 'Password must be at least 6 characters.' };
  }

  const accounts = loadTestAccounts();
  if (accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
    return { error: 'That email already exists. Switch to Sign in instead.' };
  }

  const account: TestAccount = {
    id: `test-${Date.now()}`,
    name: cleanName,
    username: toUsernameHandle(cleanName || cleanEmail.split('@')[0]),
    email: cleanEmail,
    password: payload.password,
    role: 'member',
    createdAt: Date.now(),
    consent: payload.consent,
  };
  saveTestAccounts([account, ...accounts]);
  saveTestSession(account);
  return { account };
}
