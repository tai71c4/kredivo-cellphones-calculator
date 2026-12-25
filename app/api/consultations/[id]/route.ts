import mongoose from 'mongoose';
import { NextResponse } from 'next/server';
import { getAuthenticatedStaff } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { APPROVED_LIMIT_BOUNDS, isApprovedStatus } from '@/lib/pricingConfig';
import {
  isValidApprovedLimit,
  isValidConsultationStatus,
} from '@/lib/validations';
import {
  Consultation,
  toConsultationDTO,
  type ConsultationRecordLike,
} from '@/models/Consultation';

export const preferredRegion = 'sin1';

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

  const payload = body as Record<string, unknown>;
  const rawStatus = payload.status;
  if (!isValidConsultationStatus(rawStatus)) {
    return NextResponse.json(
      {
        error:
          'Trạng thái không hợp lệ (chỉ nhận APPROVED, APPROVED_UNUSED hoặc REJECTED).',
      },
      { status: 400 }
    );
  }

  const setUpdate: Record<string, unknown> = { status: rawStatus };
  const unsetUpdate: Record<string, ''> = {};

  if (isApprovedStatus(rawStatus)) {
    const rawLimit = payload.approvedLimit;
    if (rawLimit !== undefined && rawLimit !== null && rawLimit !== '') {
      if (!isValidApprovedLimit(rawLimit)) {
        return NextResponse.json(
          {
            error: `Hạn mức duyệt phải là số nguyên từ 1 đến ${APPROVED_LIMIT_BOUNDS.MAX.toLocaleString('vi-VN')} đ.`,
          },
          { status: 400 }
        );
      }
      setUpdate.approvedLimit = rawLimit;
    } else {
      unsetUpdate.approvedLimit = '';
    }
  } else {
    unsetUpdate.approvedLimit = '';
  }

  const updateDoc: Record<string, unknown> = { $set: setUpdate };
  if (Object.keys(unsetUpdate).length > 0) {
    updateDoc.$unset = unsetUpdate;
  }

  try {
    await connectDB();
    const updated = await Consultation.findByIdAndUpdate(id, updateDoc, {
      new: true,
      runValidators: true,
    }).lean<ConsultationRecordLike | null>();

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
