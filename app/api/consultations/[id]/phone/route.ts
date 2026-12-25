import mongoose from 'mongoose';
import { NextResponse } from 'next/server';
import { getAuthenticatedStaff } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { Consultation } from '@/models/Consultation';

export const preferredRegion = 'sin1';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedStaff(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Chưa đăng nhập hoặc phiên làm việc đã hết hạn.' },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) {
    return NextResponse.json(
      { error: 'Mã bản ghi không hợp lệ.' },
      { status: 400 }
    );
  }

  try {
    await connectDB();
    const record = await Consultation.findById(id)
      .select({ customerPhone: 1 })
      .lean<{ _id: unknown; customerPhone: string } | null>();

    if (!record) {
      return NextResponse.json(
        { error: 'Không tìm thấy bản ghi tư vấn.' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        id: String(record._id),
        customerPhone: record.customerPhone,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Không thể lấy số điện thoại lúc này. Vui lòng thử lại.' },
      { status: 500 }
    );
  }
}
