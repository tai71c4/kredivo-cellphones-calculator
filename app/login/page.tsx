'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [staffId, setStaffId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedStaffId = staffId.trim();
    if (!trimmedStaffId || !password) {
      setErrorMessage('Vui lòng nhập đầy đủ mã nhân viên và mật khẩu/PIN.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staffId: trimmedStaffId,
          password,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        staffId?: string;
      };

      if (!response.ok) {
        setErrorMessage(
          data.error ?? 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.'
        );
        return;
      }

      router.replace('/');
      router.refresh();
    } catch {
      setErrorMessage(
        'Không thể kết nối máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-red-50/90 via-[#fbf7f7] to-[#fbf7f7] px-4 py-8">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3.5 h-24 w-24 overflow-hidden rounded-full bg-white p-1 shadow-md ring-2 ring-kredivo/20">
            <Image
              src="/logo.jpg"
              alt="Logo Kredivo × CellphoneS"
              width={96}
              height={96}
              sizes="96px"
              priority
              className="h-full w-full rounded-full object-cover"
            />
          </div>
          <div className="mx-auto mb-2.5 inline-flex items-center gap-2 rounded-full border border-kredivo-border bg-kredivo-light px-3.5 py-1.5 text-xs font-semibold text-kredivo-dark">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Ứng dụng nội bộ nhân viên tư vấn</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Kredivo × <span className="text-kredivo">CellphoneS</span>
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Đăng nhập để tính trả góp và quản lý lịch sử tư vấn
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 border-t-4 border-t-kredivo bg-white p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="staffId"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Mã nhân viên
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="staffId"
                  name="staffId"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="characters"
                  placeholder="Ví dụ: NV001"
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                  disabled={submitting}
                  className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-kredivo focus:outline-none focus:ring-2 focus:ring-kredivo/20 disabled:bg-slate-50"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Mật khẩu / PIN
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Nhập mật khẩu hoặc mã PIN"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting}
                  className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-12 text-base text-slate-900 placeholder:text-slate-400 focus:border-kredivo focus:outline-none focus:ring-2 focus:ring-kredivo/20 disabled:bg-slate-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
              >
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] w-full rounded-xl bg-kredivo px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-kredivo-dark focus:outline-none focus:ring-2 focus:ring-kredivo/40 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>
          </form>
        </section>

        <p className="mt-5 text-center text-xs text-slate-400">
          Phiên làm việc tự động hết hạn sau 12 giờ để bảo vệ dữ liệu khách hàng.
        </p>
      </div>
    </main>
  );
}
