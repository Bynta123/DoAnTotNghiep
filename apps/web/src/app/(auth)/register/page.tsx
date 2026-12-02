'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { GoogleAuthButton } from '../../../components/google-auth-button';
import { Logo } from '../../../components/logo';
import { Button } from '../../../components/ui/button';
import { Card } from '../../../components/ui/card';
import { useAuth } from '../../../context/auth-context';
import { ApiError } from '../../../lib/api-client';

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPhoneError(null);

    if (password !== confirmPassword) {
      setError('Mật khẩu nhập lại không khớp');
      return;
    }

    if (password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự');
      return;
    }

    setLoading(true);

    try {
      await register({
        fullName,
        email,
        phone: phone || undefined,
        password,
      });
      router.push('/');
    } catch (err: unknown) {
      const status =
        err instanceof ApiError
          ? err.status
          : typeof err === 'object' && err !== null && 'status' in err
            ? (err as { status?: number }).status
            : undefined;
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Đăng ký không thành công, vui lòng thử lại';
      if (status === 409 && /điện thoại|phone/i.test(msg)) {
        setPhoneError(msg);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md bg-surface-card/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 border border-white/10 shadow-2xl my-6">
      <div className="text-center mb-6">
        <Logo size="lg" showSlogan />
        <p className="text-white/60 text-xs tracking-wider uppercase mt-3">
          Tạo tài khoản để nhận điểm thưởng & ưu đãi độc quyền
        </p>
      </div>

      {error && (
        <div
          className="mb-5 p-3.5 bg-red-950/60 border border-red-500/30 text-red-200 text-xs rounded-xl"
          role="alert"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-amber-200/80 mb-1.5">
            Họ và tên
          </label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nguyễn Văn A"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-white/15 bg-surface-base text-white placeholder-white/30 focus:ring-2 focus:ring-amber-400 focus:border-amber-400 outline-none text-sm transition"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-amber-200/80 mb-1.5">
            Địa chỉ Email
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tenban@example.com"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-white/15 bg-surface-base text-white placeholder-white/30 focus:ring-2 focus:ring-amber-400 focus:border-amber-400 outline-none text-sm transition"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-amber-200/80 mb-1.5">
            Số điện thoại
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (phoneError) setPhoneError(null);
            }}
            placeholder="0912 345 678"
            aria-invalid={Boolean(phoneError)}
            className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl border bg-surface-base text-white placeholder-white/30 outline-none text-sm transition ${
              phoneError
                ? 'border-red-400 focus:ring-2 focus:ring-red-400/50 focus:border-red-400'
                : 'border-white/15 focus:ring-2 focus:ring-amber-400 focus:border-amber-400'
            }`}
          />
          {phoneError && (
            <p className="mt-1.5 text-xs text-red-300" role="alert">
              {phoneError}
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-amber-200/80 mb-1.5">
            Mật khẩu (ít nhất 6 ký tự)
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-white/15 bg-surface-base text-white placeholder-white/30 focus:ring-2 focus:ring-amber-400 focus:border-amber-400 outline-none text-sm transition"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-amber-200/80 mb-1.5">
            Nhập lại mật khẩu
          </label>
          <input
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-white/15 bg-surface-base text-white placeholder-white/30 focus:ring-2 focus:ring-amber-400 focus:border-amber-400 outline-none text-sm transition"
          />
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          className="w-full mt-2"
        >
          {loading ? 'Đang tạo tài khoản...' : 'Đăng ký ngay'}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-white/10" />
        <span className="text-[11px] uppercase tracking-widest text-white/40">
          hoặc
        </span>
        <div className="h-px flex-1 bg-white/10" />
      </div>

      <GoogleAuthButton label="Đăng ký nhanh với Google" disabled={loading} />

      <div className="mt-8 text-center text-xs text-white/50 border-t border-white/10 pt-5">
        Đã có tài khoản?{' '}
        <Link
          href="/login"
          className="font-semibold text-amber-300 hover:text-amber-200 underline ml-1"
        >
          Đăng nhập
        </Link>
      </div>
    </Card>
  );
}
