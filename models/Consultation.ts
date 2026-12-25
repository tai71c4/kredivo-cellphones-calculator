import mongoose, { Schema, type Document, type Model } from 'mongoose';
import { maskPhoneNumber } from '@/lib/formatCurrency';
import {
  APPROVED_LIMIT_BOUNDS,
  BIRTH_YEAR_LIMITS,
  CONSULTATION_STATUSES,
  CUSTOMER_TYPES,
  PRICE_LIMITS,
  SUPPORTED_TERMS,
  getDataRetentionSeconds,
  isApprovedStatus,
} from '@/lib/pricingConfig';
import {
  GMAIL_REGEX,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  PHONE_REGEX,
  PRODUCT_MAX_LENGTH,
  PRODUCT_MIN_LENGTH,
  isValidApprovedLimit,
  isValidBirthYear,
  normalizeEmail,
  normalizePhone,
} from '@/lib/validations';
import type {
  ConsultationDTO,
  ConsultationStatus,
  CustomerType,
  InstallmentTerm,
} from '@/types/consultation';

export interface IConsultation {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  birthYear?: number;
  productName: string;
  price: number;
  customerType: CustomerType;
  hasInsurance: boolean;
  selectedTerm: InstallmentTerm;
  status: ConsultationStatus;
  approvedLimit?: number;
  monthlyPayment: number;
  principalPerMonth: number;
  insuranceTotal: number;
  insurancePerMonth: number;
  systemFeePerMonth: number;
  consentGiven: boolean;
  consentAt: Date;
  staffId: string;
  clientRequestId: string;
  createdAt: Date;
}

export interface ConsultationDocument extends IConsultation, Document {}

const ConsultationSchema = new Schema<ConsultationDocument>(
  {
    customerName: {
      type: String,
      required: [true, 'Tên khách hàng là bắt buộc.'],
      trim: true,
      minlength: [NAME_MIN_LENGTH, `Tên khách hàng tối thiểu ${NAME_MIN_LENGTH} ký tự.`],
      maxlength: [NAME_MAX_LENGTH, `Tên khách hàng tối đa ${NAME_MAX_LENGTH} ký tự.`],
    },
    customerPhone: {
      type: String,
      required: [true, 'Số điện thoại khách hàng là bắt buộc.'],
      trim: true,
      set: (value: unknown) =>
        typeof value === 'string' ? normalizePhone(value) : value,
      validate: {
        validator: (value: string) => PHONE_REGEX.test(value),
        message: 'Số điện thoại không đúng định dạng Việt Nam (0xxxxxxxxx).',
      },
    },
    customerEmail: {
      type: String,
      trim: true,
      lowercase: true,
      set: (value: unknown) => {
        if (typeof value !== 'string') return undefined;
        const normalized = normalizeEmail(value);
        return normalized.length > 0 ? normalized : undefined;
      },
      validate: {
        validator: function (this: ConsultationDocument, value: string | undefined) {
          if (value === undefined || value === null) {
            return true;
          }
          if (this.customerType !== 'STUDENT') {
            return false;
          }
          return typeof value === 'string' && GMAIL_REGEX.test(value);
        },
        message: 'Email HSSV phải là địa chỉ @gmail.com hợp lệ.',
      },
    },
    birthYear: {
      type: Number,
      min: [BIRTH_YEAR_LIMITS.MIN, `Năm sinh tối thiểu ${BIRTH_YEAR_LIMITS.MIN}.`],
      validate: {
        validator: (value: number | undefined | null) =>
          value === undefined || value === null || isValidBirthYear(value),
        message: 'Năm sinh không hợp lệ.',
      },
    },
    productName: {
      type: String,
      required: [true, 'Tên sản phẩm là bắt buộc.'],
      trim: true,
      minlength: [PRODUCT_MIN_LENGTH, `Tên sản phẩm tối thiểu ${PRODUCT_MIN_LENGTH} ký tự.`],
      maxlength: [PRODUCT_MAX_LENGTH, `Tên sản phẩm tối đa ${PRODUCT_MAX_LENGTH} ký tự.`],
    },
    price: {
      type: Number,
      required: [true, 'Giá sản phẩm là bắt buộc.'],
      min: [PRICE_LIMITS.MIN, 'Giá sản phẩm phải lớn hơn 0.'],
      max: [PRICE_LIMITS.MAX, `Giá sản phẩm tối đa ${PRICE_LIMITS.MAX} VNĐ.`],
      validate: {
        validator: (value: number) => Number.isInteger(value),
        message: 'Giá sản phẩm phải là số nguyên.',
      },
    },
    customerType: {
      type: String,
      enum: CUSTOMER_TYPES,
      default: 'REGULAR',
      required: true,
    },
    hasInsurance: {
      type: Boolean,
      default: true,
      required: true,
    },
    selectedTerm: {
      type: Number,
      enum: SUPPORTED_TERMS,
      required: [true, 'Kỳ hạn trả góp là bắt buộc.'],
    },
    status: {
      type: String,
      enum: CONSULTATION_STATUSES,
      default: 'APPROVED',
      required: true,
    },
    approvedLimit: {
      type: Number,
      min: [APPROVED_LIMIT_BOUNDS.MIN, 'Hạn mức duyệt phải lớn hơn 0.'],
      max: [
        APPROVED_LIMIT_BOUNDS.MAX,
        `Hạn mức duyệt tối đa ${APPROVED_LIMIT_BOUNDS.MAX} VNĐ.`,
      ],
      validate: {
        validator: (value: number | undefined | null) =>
          value === undefined || value === null || isValidApprovedLimit(value),
        message: 'Hạn mức duyệt không hợp lệ.',
      },
    },
    monthlyPayment: {
      type: Number,
      required: true,
      min: 0,
    },
    principalPerMonth: {
      type: Number,
      required: true,
      min: 0,
    },
    insuranceTotal: {
      type: Number,
      required: true,
      min: 0,
    },
    insurancePerMonth: {
      type: Number,
      required: true,
      min: 0,
    },
    systemFeePerMonth: {
      type: Number,
      required: true,
      min: 0,
    },
    consentGiven: {
      type: Boolean,
      required: true,
      validate: {
        validator: (value: boolean) => value === true,
        message: 'Khách hàng phải đồng ý cho lưu thông tin liên hệ.',
      },
    },
    consentAt: {
      type: Date,
      required: true,
    },
    staffId: {
      type: String,
      required: true,
      trim: true,
    },
    clientRequestId: {
      type: String,
      required: true,
      trim: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    versionKey: false,
  }
);

// Enforce that REGULAR customers never store an email address and REJECTED never stores approvedLimit
ConsultationSchema.pre('validate', function (next) {
  if (this.customerType !== 'STUDENT') {
    this.customerEmail = undefined;
  }
  if (!isApprovedStatus(this.status)) {
    this.approvedLimit = undefined;
  }
  next();
});

// Indexes required by PRD Section 3
ConsultationSchema.index({ createdAt: -1 });
ConsultationSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: getDataRetentionSeconds() }
);
ConsultationSchema.index({ customerPhone: 1 });
ConsultationSchema.index({ customerName: 1 });
ConsultationSchema.index({ productName: 1 });
ConsultationSchema.index({ status: 1, createdAt: -1 });
ConsultationSchema.index({ clientRequestId: 1 }, { unique: true });

export const Consultation: Model<ConsultationDocument> =
  (mongoose.models.Consultation as Model<ConsultationDocument> | undefined) ??
  mongoose.model<ConsultationDocument>('Consultation', ConsultationSchema);

export interface ConsultationRecordLike {
  _id: unknown;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  birthYear?: number | null;
  productName: string;
  price: number;
  customerType: CustomerType;
  hasInsurance: boolean;
  selectedTerm: InstallmentTerm;
  status?: ConsultationStatus | string;
  approvedLimit?: number | null;
  monthlyPayment: number;
  principalPerMonth: number;
  insuranceTotal: number;
  insurancePerMonth: number;
  systemFeePerMonth: number;
  consentGiven: boolean;
  consentAt: Date | string;
  staffId: string;
  clientRequestId: string;
  createdAt: Date | string;
}

/**
 * Serializes a Consultation document into a safe DTO with masked phone number by default.
 */
export function toConsultationDTO(doc: ConsultationRecordLike): ConsultationDTO {
  const consentAtIso =
    doc.consentAt instanceof Date
      ? doc.consentAt.toISOString()
      : new Date(doc.consentAt).toISOString();
  const createdAtIso =
    doc.createdAt instanceof Date
      ? doc.createdAt.toISOString()
      : new Date(doc.createdAt).toISOString();

  const normalizedStatus: ConsultationStatus =
    doc.status === 'REJECTED'
      ? 'REJECTED'
      : doc.status === 'APPROVED_UNUSED'
        ? 'APPROVED_UNUSED'
        : 'APPROVED';

  return {
    id: String(doc._id),
    customerName: doc.customerName,
    customerPhoneMasked: maskPhoneNumber(doc.customerPhone),
    ...(doc.customerType === 'STUDENT' && doc.customerEmail
      ? { customerEmail: doc.customerEmail }
      : {}),
    ...(typeof doc.birthYear === 'number' ? { birthYear: doc.birthYear } : {}),
    productName: doc.productName,
    price: doc.price,
    customerType: doc.customerType,
    hasInsurance: doc.hasInsurance,
    selectedTerm: doc.selectedTerm,
    status: normalizedStatus,
    ...(isApprovedStatus(normalizedStatus) && typeof doc.approvedLimit === 'number'
      ? { approvedLimit: doc.approvedLimit }
      : {}),
    monthlyPayment: doc.monthlyPayment,
    principalPerMonth: doc.principalPerMonth,
    insuranceTotal: doc.insuranceTotal,
    insurancePerMonth: doc.insurancePerMonth,
    systemFeePerMonth: doc.systemFeePerMonth,
    consentGiven: doc.consentGiven,
    consentAt: consentAtIso,
    staffId: doc.staffId,
    clientRequestId: doc.clientRequestId,
    createdAt: createdAtIso,
  };
}
