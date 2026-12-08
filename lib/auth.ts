import bcrypt from 'bcryptjs';
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  parseCookieValue,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
} from '@/lib/session';

export {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
};

// Dummy bcrypt hash used to equalize timing when staffId does not exist
const DUMMY_BCRYPT_HASH =
  '$2a$10$CwTycUXWue0Thq9StjUM0uJ8l/8M8u8y8z8a8b8c8d8e8f8g8h8i8';

/**
 * Parses STAFF_ACCOUNTS from environment variable.
 * Expected format: NV001:<bcrypt_hash>,NV002:<bcrypt_hash>
 */
export function parseStaffAccounts(
  rawAccounts = process.env.STAFF_ACCOUNTS ?? ''
): Map<string, string> {
  const map = new Map<string, string>();
  const trimmed = rawAccounts.trim();
  if (!trimmed) return map;

  const entries = trimmed.split(',');
  for (const entry of entries) {
    const clean = entry.trim();
    if (!clean) continue;
    const colonIdx = clean.indexOf(':');
    if (colonIdx <= 0) continue;
    const staffId = clean.slice(0, colonIdx).trim().toUpperCase();
    const hash = clean.slice(colonIdx + 1).trim();
    if (staffId && hash) {
      map.set(staffId, hash);
    }
  }
  return map;
}

/**
 * Verifies staff credentials against STAFF_ACCOUNTS using bcrypt.
 * Returns normalized staffId on success, or null on failure.
 */
export async function verifyStaffCredentials(
  rawStaffId: string,
  password: string
): Promise<string | null> {
  const staffId = rawStaffId.trim().toUpperCase();
  if (!staffId || !password) {
    return null;
  }

  const accounts = parseStaffAccounts();
  const storedHash = accounts.get(staffId);

  if (!storedHash) {
    await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
    return null;
  }

  const matched = await bcrypt.compare(password, storedHash);
  return matched ? staffId : null;
}

/**
 * Extracts authenticated staff session from a Request's httpOnly session cookie.
 */
export async function getAuthenticatedStaff(
  request: Request
): Promise<SessionPayload | null> {
  const token = parseCookieValue(
    request.headers.get('cookie'),
    SESSION_COOKIE_NAME
  );
  return verifySessionToken(token);
}

/**
 * Extracts client IP address from standard proxy headers for rate limiting.
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

export function getSessionCookieConfig(token: string) {
  return {
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function getClearSessionCookieConfig() {
  return {
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 0,
  };
}
