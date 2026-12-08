import { NextResponse } from 'next/server';
import { getClearSessionCookieConfig } from '@/lib/auth';

export async function POST() {
  const response = NextResponse.json({ ok: true }, { status: 200 });
  response.cookies.set(getClearSessionCookieConfig());
  return response;
}
