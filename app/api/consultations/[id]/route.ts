import mongoose from 'mongoose';
import { NextResponse } from 'next/server';
import { getAuthenticatedStaff } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { isValidConsultationStatus } from '@/lib/validations';
import {
  Consultation,
  toConsultationDTO,
  type ConsultationRecordLike,
} from '@/models/Consultation';

export async function PATCH(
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Dữ liệu gửi lên không đúng định dạng JSON.' },
      { status: 400 }
    );
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json(
      { error: 'Dữ liệu cập nhật không hợp lệ.' },
      { status: 400 }
    );
  }

  const rawStatus = (body as Record<string, unknown>).status;
  if (!isValidConsultationStatus(rawStatus)) {
    return NextResponse.json(
      { error: 'Trạng thái không hợp lệ (chỉ nhận PENDING, APPROVED, REJECTED).' },
      { status: 400 }
    );
  }

  try {
    await connectDB();
    const updated = await Consultation.findByIdAndUpdate(
      id,
      { $set: { status: rawStatus } },
      { new: true, runValidators: true }
    ).lean<ConsultationRecordLike | null>();

    if (!updated) {
      return NextResponse.json(
        { error: 'Không tìm thấy bản ghi tư vấn.' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { item: toConsultationDTO(updated) },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Không thể cập nhật trạng thái lúc này. Vui lòng thử lại.' },
      { status: 500 }
    );
  }
}
