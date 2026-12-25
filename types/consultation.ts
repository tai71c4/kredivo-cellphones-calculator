export type CustomerType = 'STUDENT' | 'REGULAR';

export type InstallmentTerm = 3 | 6 | 9 | 12;

export type ConsultationStatus = 'APPROVED' | 'APPROVED_UNUSED' | 'REJECTED';

export interface InstallmentCalculationInput {
  price: number;
  term: InstallmentTerm;
  customerType: CustomerType;
  hasInsurance: boolean;
}

export interface InstallmentCalculationResult {
  term: InstallmentTerm;
  price: number;
  customerType: CustomerType;
  hasInsurance: boolean;
  principalPerMonth: number;
  insuranceTotal: number;
  insurancePerMonth: number;
  systemFeePerMonth: number;
  monthlyPayment: number;
  totalPayable: number;
}

export interface ConsultationCreatePayload {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  birthYear?: number;
  productName: string;
  price: number;
  customerType: CustomerType;
  hasInsurance: boolean;
  selectedTerm: InstallmentTerm;
  status?: ConsultationStatus;
  approvedLimit?: number;
  consentGiven: boolean;
  clientRequestId: string;
}

export interface ValidatedConsultationInput {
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
  consentGiven: true;
  clientRequestId: string;
}

export interface ConsultationDTO {
  id: string;
  customerName: string;
  customerPhoneMasked: string;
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
  consentAt: string;
  staffId: string;
  clientRequestId: string;
  createdAt: string;
}

export interface ConsultationListResponse {
  items: ConsultationDTO[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  totalLoanAmount: number;
}
