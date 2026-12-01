'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { GoogleAuthButton } from '../../../components/google-auth-button';
import { Logo } from '../../../components/logo';
import { Button } from '../../../components/ui/button';
import { Card } from '../../../components/ui/card';
import { useAuth } from '../../../context/auth-context';

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_cancelled: 'Bạn đã hủy đăng nhập bằng Google.',
  account_locked: 'Tài khoản của bạn hiện đang bị khóa. Vui lòng liên hệ quản trị viên.',
  google_not_configured: 'Tính năng đăng nhập Google chưa được cấu hình trên máy chủ.',
  google_failed: 'Đăng nhập bằng Google không thành công. Vui lòng thử lại.',
};

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errCode = params.get('error');
    if (errCode) {
      setError(
        OAUTH_ERROR_MESSAGES[errCode] ||
          'Đăng nhập bằng Google thất bại, vui lòng thử lại.',
      );
      window.history.replaceState({}, '', '/login');
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await login(email, password);
      router.push('/');
    } catch (err: any) {
      setError(err.message || 'Đăng nhập không thành công, vui lòng kiểm tra lại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md bg-surface-card/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 border border-white/10 shadow-2xl">
      <div className="text-center mb-6">
        <Logo size="lg" showSlogan />
        <p className="text-white/60 text-xs tracking-wider uppercase mt-3">
          Đăng nhập để đặt món và nhận ưu đãi hội viên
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
            Email hoặc Số điện thoại
          </label>
          <input
            type="text"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tenban@example.com hoặc 0901234567"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-white/15 bg-surface-base text-white placeholder-white/30 focus:ring-2 focus:ring-amber-400 focus:border-amber-400 outline-none text-sm transition"
          />
        </div>

        <div>
          <div className="flex justify-between items-center mb-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-amber-200/80">
              Mật khẩu
            </label>
            <Link
              href="/forgot-password"
              className="text-xs text-amber-400/80 hover:text-amber-300 hover:underline transition"
            >
              Quên mật khẩu?
            </Link>
          </div>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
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
          {loading ? 'Đang xác thực...' : 'Đăng nhập'}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-white/10" />
        <span className="text-[11px] uppercase tracking-widest text-white/40">
          hoặc
        </span>
        <div className="h-px flex-1 bg-white/10" />
      </div>

      <GoogleAuthButton disabled={loading} />

      <div className="mt-8 text-center text-xs text-white/50 border-t border-white/10 pt-5">
        Chưa có tài khoản?{' '}
        <Link
          href="/register"
          className="font-semibold text-amber-300 hover:text-amber-200 underline ml-1"
        >
          Đăng ký thành viên
        </Link>
      </div>
    </Card>
  );
}
