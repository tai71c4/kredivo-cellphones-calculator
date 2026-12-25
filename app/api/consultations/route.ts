import { NextResponse } from 'next/server';
import { getAuthenticatedStaff } from '@/lib/auth';
import { calculateInstallment } from '@/lib/calculations';
import { connectDB } from '@/lib/mongodb';
import { isApprovedStatus } from '@/lib/pricingConfig';
import {
  escapeRegex,
  isValidConsultationStatus,
  normalizePhone,
  validateConsultationInput,
} from '@/lib/validations';
import {
  Consultation,
  toConsultationDTO,
  type ConsultationRecordLike,
} from '@/models/Consultation';

export const preferredRegion = 'sin1';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 20;

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function parseDateBound(raw: string | null, bound: 'start' | 'end'): Date | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (DATE_ONLY_REGEX.test(trimmed)) {
    const suffix =
      bound === 'start' ? 'T00:00:00.000+07:00' : 'T23:59:59.999+07:00';
    const parsed = new Date(`${trimmed}${suffix}`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function isDuplicateKeyError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const errObj = error as { code?: unknown };
  return errObj.code === 11000;
}

export async function GET(request: Request) {
  const session = await getAuthenticatedStaff(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Chưa đăng nhập hoặc phiên làm việc đã hết hạn.' },
      { status: 401 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);

    const rawPage = Number.parseInt(searchParams.get('page') ?? '', 10);
    const page =
      Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : DEFAULT_PAGE;

    const rawLimit = Number.parseInt(searchParams.get('limit') ?? '', 10);
    const limit =
      Number.isFinite(rawLimit) && rawLimit >= 1
        ? Math.min(rawLimit, MAX_LIMIT)
        : DEFAULT_LIMIT;

    const queryText = (searchParams.get('q') ?? '').trim();
    const rawStatus = (searchParams.get('status') ?? '').trim().toUpperCase();
    const statusFilter = isValidConsultationStatus(rawStatus) ? rawStatus : null;
    const fromDate = parseDateBound(searchParams.get('from'), 'start');
    const toDate = parseDateBound(searchParams.get('to'), 'end');

    const andConditions: Record<string, unknown>[] = [];

    if (queryText.length > 0) {
      const safeRegex = escapeRegex(queryText);
      const orConditions: Record<string, unknown>[] = [
        { customerName: { $regex: safeRegex, $options: 'i' } },
        { productName: { $regex: safeRegex, $options: 'i' } },
        { customerPhone: { $regex: safeRegex, $options: 'i' } },
      ];

      // Also support searching formatted phones ("0912 345 789", "+84912...") or last 4 digits
      const normalizedPhoneSearch = normalizePhone(queryText).replace(/\D/g, '');
      if (normalizedPhoneSearch.length >= 3) {
        const safeDigits = escapeRegex(normalizedPhoneSearch);
        orConditions.push({
          customerPhone: { $regex: safeDigits },
        });
      }

      andConditions.push({ $or: orConditions });
    }

    if (statusFilter) {
      if (statusFilter === 'APPROVED') {
        andConditions.push({
          status: { $nin: ['REJECTED', 'APPROVED_UNUSED'] },
        });
      } else {
        andConditions.push({ status: statusFilter });
      }
    }

    if (fromDate || toDate) {
      const createdAtFilter: Record<string, Date> = {};
      if (fromDate) createdAtFilter.$gte = fromDate;
      if (toDate) createdAtFilter.$lte = toDate;
      andConditions.push({ createdAt: createdAtFilter });
    }

    const filter: Record<string, unknown> =
      andConditions.length === 0
        ? {}
        : andConditions.length === 1
          ? (andConditions[0] ?? {})
          : { $and: andConditions };

    await connectDB();

    const skip = (page - 1) * limit;
    const [docs, summaryAgg] = await Promise.all([
      Consultation.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean<ConsultationRecordLike[]>(),
      Consultation.aggregate<{ total: number; totalLoanAmount: number }>([
        { $match: filter },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            totalLoanAmount: { $sum: '$price' },
          },
        },
      ]),
    ]);

    const summary = summaryAgg[0] ?? { total: 0, totalLoanAmount: 0 };
    const total = summary.total;
    const totalLoanAmount = summary.totalLoanAmount;
    const items = docs.map((doc) => toConsultationDTO(doc));
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return NextResponse.json(
      {
        items,
        page,
        limit,
        total,
        totalPages,
        totalLoanAmount,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Không thể tải lịch sử tư vấn. Vui lòng thử lại.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getAuthenticatedStaff(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Chưa đăng nhập hoặc phiên làm việc đã hết hạn.' },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: 'Dữ liệu gửi lên không đúng định dạng JSON.',
        fieldErrors: { _form: 'Dữ liệu gửi lên không đúng định dạng JSON.' },
      },
      { status: 400 }
    );
  }

  const validation = validateConsultationInput(body);
  if (!validation.valid) {
    return NextResponse.json(
      {
        error: 'Dữ liệu tư vấn không hợp lệ. Vui lòng kiểm tra lại các trường thông tin.',
        fieldErrors: validation.fieldErrors,
      },
      { status: 400 }
    );
  }

  const validated = validation.data;

  // Server strictly recalculates all installment amounts; client-supplied numbers are ignored.
  const calculated = calculateInstallment({
    price: validated.price,
    term: validated.selectedTerm,
    customerType: validated.customerType,
    hasInsurance: validated.hasInsurance,
  });

  try {
    await connectDB();

    const created = await Consultation.create({
      customerName: validated.customerName,
      customerPhone: validated.customerPhone,
      ...(validated.customerType === 'STUDENT' && validated.customerEmail
        ? { customerEmail: validated.customerEmail }
        : {}),
      ...(validated.birthYear !== undefined
        ? { birthYear: validated.birthYear }
        : {}),
      productName: validated.productName,
      price: validated.price,
      customerType: validated.customerType,
      hasInsurance: validated.hasInsurance,
      selectedTerm: validated.selectedTerm,
      status: validated.status,
      ...(isApprovedStatus(validated.status) &&
      validated.approvedLimit !== undefined
        ? { approvedLimit: validated.approvedLimit }
        : {}),
      monthlyPayment: calculated.monthlyPayment,
      principalPerMonth: calculated.principalPerMonth,
      insuranceTotal: calculated.insuranceTotal,
      insurancePerMonth: calculated.insurancePerMonth,
      systemFeePerMonth: calculated.systemFeePerMonth,
      consentGiven: true,
      consentAt: new Date(),
      staffId: session.staffId,
      clientRequestId: validated.clientRequestId,
    });

    return NextResponse.json(
      {
        item: toConsultationDTO(created.toObject() as ConsultationRecordLike),
        deduplicated: false,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (isDuplicateKeyError(error)) {
      try {
        const existing = await Consultation.findOne({
          clientRequestId: validated.clientRequestId,
        }).lean<ConsultationRecordLike | null>();

        if (existing) {
          return NextResponse.json(
            {
              item: toConsultationDTO(existing),
              deduplicated: true,
            },
            { status: 200 }
          );
        }
      } catch {
        // Fall through to generic 500 without logging PII
      }
    }

    return NextResponse.json(
      { error: 'Không thể lưu phiếu tư vấn lúc này. Vui lòng thử lại.' },
      { status: 500 }
    );
  }
}
