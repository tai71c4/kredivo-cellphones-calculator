import { NextResponse } from 'next/server';
import { getAuthenticatedStaff } from '@/lib/auth';

export async function GET(request: Request) {
  const session = await getAuthenticatedStaff(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Chưa đăng nhập hoặc phiên làm việc đã hết hạn.' },
      { status: 401 }
    );
  }

  return NextResponse.json({ staffId: session.staffId }, { status: 200 });
}
