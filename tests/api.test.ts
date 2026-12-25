import bcrypt from 'bcryptjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory mock store for Consultation model
interface MockDoc {
  _id: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  birthYear?: number;
  productName: string;
  price: number;
  customerType: 'STUDENT' | 'REGULAR';
  hasInsurance: boolean;
  selectedTerm: 3 | 6 | 9 | 12;
  status: 'APPROVED' | 'APPROVED_UNUSED' | 'REJECTED';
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

const mockStore: MockDoc[] = [];
let idCounter = 1;

function makeObjectIdHex(n: number): string {
  return n.toString(16).padStart(24, '0');
}

function matchesFilter(doc: MockDoc, filter: Record<string, unknown>): boolean {
  if (Array.isArray(filter.$and)) {
    const andMatched = filter.$and.every((cond) =>
      matchesFilter(doc, cond as Record<string, unknown>)
    );
    if (!andMatched) return false;
  }

  if (Array.isArray(filter.$or)) {
    const orMatched = filter.$or.some((cond) =>
      matchesFilter(doc, cond as Record<string, unknown>)
    );
    if (!orMatched) return false;
  }

  for (const [key, value] of Object.entries(filter)) {
    if (key === '$or' || key === '$and') continue;
    if (key === 'createdAt' && value && typeof value === 'object') {
      const range = value as { $gte?: Date; $lte?: Date };
      if (range.$gte && doc.createdAt < range.$gte) return false;
      if (range.$lte && doc.createdAt > range.$lte) return false;
      continue;
    }

    const docVal = doc[key as keyof MockDoc];
    if (value && typeof value === 'object' && '$nin' in value) {
      const ninSpec = (value as { $nin: unknown[] }).$nin;
      if (ninSpec.includes(docVal)) return false;
    } else if (value && typeof value === 'object' && '$ne' in value) {
      const neSpec = (value as { $ne: unknown }).$ne;
      if (docVal === neSpec) return false;
    } else if (value && typeof value === 'object' && '$exists' in value) {
      const existsSpec = (value as { $exists: boolean }).$exists;
      const actuallyExists = docVal !== undefined;
      if (actuallyExists !== existsSpec) return false;
    } else if (value && typeof value === 'object' && '$regex' in value) {
      const regexSpec = value as { $regex: string; $options?: string };
      const re = new RegExp(regexSpec.$regex, regexSpec.$options ?? '');
      if (typeof docVal !== 'string' || !re.test(docVal)) return false;
    } else if (docVal !== value) {
      return false;
    }
  }
  return true;
}

vi.mock('@/lib/mongodb', () => ({
  connectDB: vi.fn(async () => ({})),
}));

vi.mock('@/models/Consultation', async () => {
  const actual = await vi.importActual<typeof import('@/models/Consultation')>(
    '@/models/Consultation'
  );

  const MockConsultation = {
    create: vi.fn(async (data: Omit<MockDoc, '_id' | 'createdAt'>) => {
      const duplicate = mockStore.find(
        (item) => item.clientRequestId === data.clientRequestId
      );
      if (duplicate) {
        const err = new Error('E11000 duplicate key error') as Error & {
          code: number;
        };
        err.code = 11000;
        throw err;
      }

      const doc: MockDoc = {
        ...data,
        _id: makeObjectIdHex(idCounter++),
        createdAt: new Date(),
      };
      mockStore.push(doc);
      return {
        toObject: () => doc,
      };
    }),

    findOne: vi.fn((query: Record<string, unknown>) => ({
      lean: async () =>
        mockStore.find((item) => matchesFilter(item, query)) ?? null,
    })),

    findById: vi.fn((id: string) => ({
      select: () => ({
        lean: async () => mockStore.find((item) => item._id === id) ?? null,
      }),
    })),

    findByIdAndUpdate: vi.fn(
      (
        id: string,
        update: { $set?: Partial<MockDoc>; $unset?: Record<string, unknown> }
      ) => ({
        lean: async () => {
          const found = mockStore.find((item) => item._id === id);
          if (!found) return null;
          if (update.$set) {
            Object.assign(found, update.$set);
          }
          if (update.$unset) {
            for (const key of Object.keys(update.$unset)) {
              delete found[key as keyof MockDoc];
            }
          }
          return found;
        },
      })
    ),

    find: vi.fn((filter: Record<string, unknown>) => {
      let matched = mockStore.filter((item) => matchesFilter(item, filter));
      let skipCount = 0;
      let limitCount = matched.length;

      const chain = {
        sort: (sortSpec: Record<string, number>) => {
          if (sortSpec.createdAt === -1) {
            matched = [...matched].sort(
              (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
            );
          }
          return chain;
        },
        skip: (n: number) => {
          skipCount = n;
          return chain;
        },
        limit: (n: number) => {
          limitCount = n;
          return chain;
        },
        lean: async () => matched.slice(skipCount, skipCount + limitCount),
      };
      return chain;
    }),

    countDocuments: vi.fn(async (filter: Record<string, unknown>) => {
      return mockStore.filter((item) => matchesFilter(item, filter)).length;
    }),

    aggregate: vi.fn(
      async (pipeline: Array<{ $match?: Record<string, unknown> }>) => {
        const matchStage = pipeline.find((s) => s.$match)?.$match ?? {};
        const matched = mockStore.filter((item) =>
          matchesFilter(item, matchStage)
        );
        if (matched.length === 0) return [];
        const totalLoanAmount = matched.reduce(
          (sum, item) => sum + item.price,
          0
        );
        return [{ _id: null, total: matched.length, totalLoanAmount }];
      }
    ),
  };

  return {
    ...actual,
    Consultation: MockConsultation,
  };
});

import { POST as loginPOST } from '@/app/api/auth/login/route';
import { GET as phoneGET } from '@/app/api/consultations/[id]/phone/route';
import { PATCH as consultationPATCH } from '@/app/api/consultations/[id]/route';
import {
  GET as consultationsGET,
  POST as consultationsPOST,
} from '@/app/api/consultations/route';
import { SESSION_COOKIE_NAME, signSessionToken } from '@/lib/auth';
import { calculateInstallment } from '@/lib/calculations';
import { resetAllRateLimits } from '@/lib/rateLimit';

describe('API Routes: Auth & Consultations', () => {
  let staffCookie = '';

  beforeAll(async () => {
    process.env.AUTH_SECRET = 'unit-test-secret-key-at-least-32-chars!!';
    const hash = await bcrypt.hash('123456', 4);
    process.env.STAFF_ACCOUNTS = `NV001:${hash}`;
    const token = await signSessionToken('NV001');
    staffCookie = `${SESSION_COOKIE_NAME}=${token}`;
  });

  beforeEach(() => {
    mockStore.length = 0;
    idCounter = 1;
    resetAllRateLimits();
  });

  describe('authentication & rate limiting', () => {
    it('returns 401 when unauthenticated on GET/POST consultations and phone reveal', async () => {
      const getRes = await consultationsGET(
        new Request('http://localhost/api/consultations')
      );
      expect(getRes.status).toBe(401);

      const postRes = await consultationsPOST(
        new Request('http://localhost/api/consultations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        })
      );
      expect(postRes.status).toBe(401);

      const phoneRes = await phoneGET(
        new Request('http://localhost/api/consultations/000000000000000000000001/phone'),
        { params: Promise.resolve({ id: '000000000000000000000001' }) }
      );
      expect(phoneRes.status).toBe(401);
    });

    it('logs in with valid staff credentials and sets httpOnly cookie', async () => {
      const res = await loginPOST(
        new Request('http://localhost/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-forwarded-for': '10.0.0.1',
          },
          body: JSON.stringify({ staffId: 'nv001', password: '123456' }),
        })
      );

      expect(res.status).toBe(200);
      const data = (await res.json()) as { staffId: string };
      expect(data.staffId).toBe('NV001');
      const setCookie = res.headers.get('set-cookie') ?? '';
      expect(setCookie).toContain(`${SESSION_COOKIE_NAME}=`);
      expect(setCookie.toLowerCase()).toContain('httponly');
    });

    it('returns 429 after 5 failed login attempts from the same IP and staffId', async () => {
      for (let i = 1; i <= 4; i += 1) {
        const res = await loginPOST(
          new Request('http://localhost/api/auth/login', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-forwarded-for': '10.0.0.99',
            },
            body: JSON.stringify({ staffId: 'NV001', password: 'wrong' }),
          })
        );
        expect(res.status).toBe(401);
      }

      const fifthRes = await loginPOST(
        new Request('http://localhost/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-forwarded-for': '10.0.0.99',
          },
          body: JSON.stringify({ staffId: 'NV001', password: 'wrong' }),
        })
      );
      expect(fifthRes.status).toBe(429);
      expect(fifthRes.headers.get('retry-after')).toBeTruthy();
    });
  });

  describe('POST /api/consultations', () => {
    it('ignores client-sent monthlyPayment and staffId, recalculating everything on server', async () => {
      const payload = {
        customerName: 'Trần Minh Quân',
        customerPhone: '+84 912 345 789',
        customerEmail: 'ignored@gmail.com', // REGULAR -> must be ignored
        productName: 'Samsung Galaxy S25 Ultra',
        price: 29_990_000,
        customerType: 'REGULAR',
        hasInsurance: true,
        selectedTerm: 9,
        consentGiven: true,
        clientRequestId: 'req-tamper-test-0001',
        // Tampered client values:
        monthlyPayment: 100,
        principalPerMonth: 50,
        insuranceTotal: 0,
        insurancePerMonth: 0,
        systemFeePerMonth: 0,
        staffId: 'HACKER999',
      };

      const expected = calculateInstallment({
        price: 29_990_000,
        term: 9,
        customerType: 'REGULAR',
        hasInsurance: true,
      });

      const res = await consultationsPOST(
        new Request('http://localhost/api/consultations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            cookie: staffCookie,
          },
          body: JSON.stringify(payload),
        })
      );

      expect(res.status).toBe(201);
      const data = (await res.json()) as {
        item: {
          monthlyPayment: number;
          principalPerMonth: number;
          insuranceTotal: number;
          insurancePerMonth: number;
          systemFeePerMonth: number;
          staffId: string;
          customerPhoneMasked: string;
          customerEmail?: string;
        };
        deduplicated: boolean;
      };

      expect(data.deduplicated).toBe(false);
      expect(data.item.monthlyPayment).toBe(expected.monthlyPayment);
      expect(data.item.principalPerMonth).toBe(expected.principalPerMonth);
      expect(data.item.insuranceTotal).toBe(expected.insuranceTotal);
      expect(data.item.insurancePerMonth).toBe(expected.insurancePerMonth);
      expect(data.item.systemFeePerMonth).toBe(22_000);
      expect(data.item.staffId).toBe('NV001');
      expect(data.item.customerPhoneMasked).toBe('0912 *** 789');
      expect(data.item.customerEmail).toBeUndefined();
      expect(mockStore[0]?.customerPhone).toBe('0912345789');
      expect(mockStore[0]?.customerEmail).toBeUndefined();
    });

    it('deduplicates repeated requests with the same clientRequestId (creates only 1 record)', async () => {
      const payload = {
        customerName: 'Lê Thị Hoa',
        customerPhone: '0987654321',
        customerEmail: 'Hoa.Le@GMAIL.COM',
        productName: 'MacBook Air M3',
        price: 24_000_000,
        customerType: 'STUDENT',
        hasInsurance: false,
        selectedTerm: 6,
        consentGiven: true,
        clientRequestId: 'req-idempotent-123456',
      };

      const firstRes = await consultationsPOST(
        new Request('http://localhost/api/consultations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            cookie: staffCookie,
          },
          body: JSON.stringify(payload),
        })
      );
      expect(firstRes.status).toBe(201);
      const firstBody = (await firstRes.json()) as {
        item: { id: string; customerEmail?: string };
        deduplicated: boolean;
      };
      expect(firstBody.deduplicated).toBe(false);
      expect(firstBody.item.customerEmail).toBe('hoa.le@gmail.com');

      const secondRes = await consultationsPOST(
        new Request('http://localhost/api/consultations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            cookie: staffCookie,
          },
          body: JSON.stringify(payload),
        })
      );
      expect(secondRes.status).toBe(200);
      const secondBody = (await secondRes.json()) as {
        item: { id: string };
        deduplicated: boolean;
      };
      expect(secondBody.deduplicated).toBe(true);
      expect(secondBody.item.id).toBe(firstBody.item.id);
      expect(mockStore).toHaveLength(1);
    });

    it('returns 400 with fieldErrors when consentGiven is false', async () => {
      const res = await consultationsPOST(
        new Request('http://localhost/api/consultations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            cookie: staffCookie,
          },
          body: JSON.stringify({
            customerName: 'Phạm Văn B',
            customerPhone: '0901234567',
            productName: 'iPad Air',
            price: 15_000_000,
            customerType: 'REGULAR',
            hasInsurance: true,
            selectedTerm: 3,
            consentGiven: false,
            clientRequestId: 'req-no-consent-0001',
          }),
        })
      );

      expect(res.status).toBe(400);
      const body = (await res.json()) as {
        fieldErrors: Record<string, string>;
      };
      expect(body.fieldErrors.consentGiven).toBeTruthy();
      expect(mockStore).toHaveLength(0);
    });
  });

  describe('GET /api/consultations & phone reveal', () => {
    it('masks phones in list response, supports regex-safe search, and reveals full phone on explicit endpoint', async () => {
      const createRes = await consultationsPOST(
        new Request('http://localhost/api/consultations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            cookie: staffCookie,
          },
          body: JSON.stringify({
            customerName: 'Đỗ Anh (VIP)',
            customerPhone: '0938112233',
            productName: 'iPhone 16 (128GB)',
            price: 21_000_000,
            customerType: 'REGULAR',
            hasInsurance: true,
            selectedTerm: 6,
            consentGiven: true,
            clientRequestId: 'req-list-test-0001',
          }),
        })
      );
      expect(createRes.status).toBe(201);
      const created = (await createRes.json()) as { item: { id: string } };

      // Search with regex metacharacters "(VIP)" must not throw and should match
      const listRes = await consultationsGET(
        new Request(
          'http://localhost/api/consultations?q=(VIP)&page=1&limit=50',
          { headers: { cookie: staffCookie } }
        )
      );
      expect(listRes.status).toBe(200);
      const listBody = (await listRes.json()) as {
        items: Array<{ customerPhoneMasked: string }>;
        limit: number;
        total: number;
      };
      expect(listBody.limit).toBe(20); // capped at 20
      expect(listBody.total).toBe(1);
      expect(listBody.items[0]?.customerPhoneMasked).toBe('0938 *** 233');
      expect(JSON.stringify(listBody)).not.toContain('0938112233');

      // Reveal phone endpoint returns full phone when authenticated
      const revealRes = await phoneGET(
        new Request(
          `http://localhost/api/consultations/${created.item.id}/phone`,
          { headers: { cookie: staffCookie } }
        ),
        { params: Promise.resolve({ id: created.item.id }) }
      );
      expect(revealRes.status).toBe(200);
      const revealBody = (await revealRes.json()) as { customerPhone: string };
      expect(revealBody.customerPhone).toBe('0938112233');
    });

    it('updates consultation status + approvedLimit via PATCH and filters history by status', async () => {
      const createRes = await consultationsPOST(
        new Request('http://localhost/api/consultations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            cookie: staffCookie,
          },
          body: JSON.stringify({
            customerName: 'Nguyễn Minh Khôi',
            customerPhone: '0909111222',
            birthYear: 2002,
            productName: 'iPhone 16 Pro',
            price: 28_000_000,
            customerType: 'REGULAR',
            hasInsurance: true,
            selectedTerm: 12,
            status: 'REJECTED',
            consentGiven: true,
            clientRequestId: 'req-status-test-0001',
          }),
        })
      );
      expect(createRes.status).toBe(201);
      const created = (await createRes.json()) as {
        item: { id: string; status: string; birthYear?: number; approvedLimit?: number };
      };
      expect(created.item.status).toBe('REJECTED');
      expect(created.item.birthYear).toBe(2002);
      expect(created.item.approvedLimit).toBeUndefined();

      // Update to APPROVED with approvedLimit = 20,000,000
      const patchRes = await consultationPATCH(
        new Request(`http://localhost/api/consultations/${created.item.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            cookie: staffCookie,
          },
          body: JSON.stringify({ status: 'APPROVED', approvedLimit: 20_000_000 }),
        }),
        { params: Promise.resolve({ id: created.item.id }) }
      );
      expect(patchRes.status).toBe(200);
      const patched = (await patchRes.json()) as {
        item: { status: string; approvedLimit?: number };
      };
      expect(patched.item.status).toBe('APPROVED');
      expect(patched.item.approvedLimit).toBe(20_000_000);

      // Filter by APPROVED returns 1 with totalLoanAmount = 28,000,000, filter by REJECTED returns 0
      const approvedList = await consultationsGET(
        new Request('http://localhost/api/consultations?status=APPROVED', {
          headers: { cookie: staffCookie },
        })
      );
      const approvedBody = (await approvedList.json()) as {
        total: number;
        totalLoanAmount: number;
      };
      expect(approvedBody.total).toBe(1);
      expect(approvedBody.totalLoanAmount).toBe(28_000_000);

      // Update to APPROVED_UNUSED keeping approvedLimit = 10,000,000
      const unusedPatch = await consultationPATCH(
        new Request(`http://localhost/api/consultations/${created.item.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            cookie: staffCookie,
          },
          body: JSON.stringify({
            status: 'APPROVED_UNUSED',
            approvedLimit: 10_000_000,
          }),
        }),
        { params: Promise.resolve({ id: created.item.id }) }
      );
      expect(unusedPatch.status).toBe(200);
      const unusedBody = (await unusedPatch.json()) as {
        item: { status: string; approvedLimit?: number };
      };
      expect(unusedBody.item.status).toBe('APPROVED_UNUSED');
      expect(unusedBody.item.approvedLimit).toBe(10_000_000);

      const unusedList = await consultationsGET(
        new Request('http://localhost/api/consultations?status=APPROVED_UNUSED', {
          headers: { cookie: staffCookie },
        })
      );
      const unusedListBody = (await unusedList.json()) as {
        total: number;
        totalLoanAmount: number;
      };
      expect(unusedListBody.total).toBe(1);
      expect(unusedListBody.totalLoanAmount).toBe(28_000_000);

      const rejectedList = await consultationsGET(
        new Request('http://localhost/api/consultations?status=REJECTED', {
          headers: { cookie: staffCookie },
        })
      );
      const rejectedBody = (await rejectedList.json()) as { total: number };
      expect(rejectedBody.total).toBe(0);

      // Switching back to REJECTED clears approvedLimit
      const rejectAgain = await consultationPATCH(
        new Request(`http://localhost/api/consultations/${created.item.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            cookie: staffCookie,
          },
          body: JSON.stringify({ status: 'REJECTED' }),
        }),
        { params: Promise.resolve({ id: created.item.id }) }
      );
      expect(rejectAgain.status).toBe(200);
      const rejectBody = (await rejectAgain.json()) as {
        item: { status: string; approvedLimit?: number };
      };
      expect(rejectBody.item.status).toBe('REJECTED');
      expect(rejectBody.item.approvedLimit).toBeUndefined();
    });
  });
});
