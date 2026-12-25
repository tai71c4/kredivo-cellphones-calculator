import { NextResponse } from 'next/server';
import {
  getClientIp,
  getSessionCookieConfig,
  parseStaffAccounts,
  signSessionToken,
  verifyStaffCredentials,
} from '@/lib/auth';
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordFailedLoginAttempt,
} from '@/lib/rateLimit';

export const preferredRegion = 'sin1';

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Dữ liệu đăng nhập không đúng định dạng JSON.' },
      { status: 400 }
    );
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json(
      { error: 'Vui lòng nhập mã nhân viên và mật khẩu.' },
      { status: 400 }
    );
  }

  const record = body as Record<string, unknown>;
  const rawStaffId = typeof record.staffId === 'string' ? record.staffId.trim() : '';
  const password = typeof record.password === 'string' ? record.password : '';

  if (!rawStaffId || !password) {
    return NextResponse.json(
      { error: 'Vui lòng nhập đầy đủ mã nhân viên và mật khẩu/PIN.' },
      { status: 400 }
    );
  }

  const ip = getClientIp(request);
  const rateLimit = checkLoginRateLimit(ip, rawStaffId);
  if (!rateLimit.allowed) {
    const minutes = Math.max(1, Math.ceil(rateLimit.retryAfterSeconds / 60));
    return NextResponse.json(
      {
        error: `Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau khoảng ${minutes} phút.`,
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }

  if (parseStaffAccounts().size === 0) {
    return NextResponse.json(
      { error: 'Hệ thống chưa cấu hình danh sách tài khoản nhân viên.' },
      { status: 500 }
    );
  }

  try {
    const verifiedStaffId = await verifyStaffCredentials(rawStaffId, password);
    if (!verifiedStaffId) {
      const updated = recordFailedLoginAttempt(ip, rawStaffId);
      if (!updated.allowed) {
        const minutes = Math.max(1, Math.ceil(updated.retryAfterSeconds / 60));
        return NextResponse.json(
          {
            error: `Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau khoảng ${minutes} phút.`,
            retryAfterSeconds: updated.retryAfterSeconds,
          },
          {
            status: 429,
            headers: {
              'Retry-After': String(updated.retryAfterSeconds),
            },
          }
        );
      }

      return NextResponse.json(
        {
          error: `Mã nhân viên hoặc mật khẩu không đúng (còn ${updated.remainingAttempts} lần thử).`,
        },
        { status: 401 }
      );
    }

    clearLoginRateLimit(ip, rawStaffId);
    const token = await signSessionToken(verifiedStaffId);

    const response = NextResponse.json(
      { staffId: verifiedStaffId },
      { status: 200 }
    );
    response.cookies.set(getSessionCookieConfig(token));
    return response;
  } catch {
    return NextResponse.json(
      { error: 'Không thể xử lý đăng nhập lúc này. Vui lòng thử lại.' },
      { status: 500 }
    );
  }
}
