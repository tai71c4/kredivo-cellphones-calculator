import { SignJWT, jwtVerify } from 'jose';

export const SESSION_COOKIE_NAME = 'kredivo_session';
export const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours

export interface SessionPayload {
  staffId: string;
}

function getAuthSecretBytes(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.trim().length < 16) {
    throw new Error(
      'Thiếu hoặc không hợp lệ biến môi trường AUTH_SECRET (cần tối thiểu 16 ký tự).'
    );
  }
  return new TextEncoder().encode(secret);
}

/**
 * Signs an HS256 JWT containing the authenticated staffId, valid for 12 hours.
 * Edge-runtime compatible (uses Web Crypto via jose).
 */
export async function signSessionToken(staffId: string): Promise<string> {
  const secret = getAuthSecretBytes();
  return new SignJWT({ staffId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(staffId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secret);
}

/**
 * Verifies a JWT session token. Returns null if invalid, expired, or misconfigured.
 * Edge-runtime compatible (used by middleware.ts and API routes).
 */
export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const secret = getAuthSecretBytes();
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ['HS256'],
    });
    const staffId =
      typeof payload.staffId === 'string'
        ? payload.staffId.trim()
        : typeof payload.sub === 'string'
          ? payload.sub.trim()
          : '';
    if (!staffId) return null;
    return { staffId };
  } catch {
    return null;
  }
}

/**
 * Parses a specific cookie value from a raw Cookie header string.
 */
export function parseCookieValue(
  cookieHeader: string | null,
  cookieName: string
): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    if (name === cookieName) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}
