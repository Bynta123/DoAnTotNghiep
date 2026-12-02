'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect, useState } from 'react';
import { Logo } from '../../../components/logo';
import { Button } from '../../../components/ui/button';
import { Card } from '../../../components/ui/card';
import { useToast } from '../../../components/ui/toast';
import { fetchApi } from '../../../lib/api-client';

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  const initialEmail = searchParams.get('email') || '';
  const initialToken = searchParams.get('token') || '';

  const [identifier, setIdentifier] = useState(initialEmail);
  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialEmail && !identifier) setIdentifier(initialEmail);
    if (initialToken && !token) setToken(initialToken);
  }, [initialEmail, initialToken, identifier, token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!identifier.trim()) {
      setError('Vui lòng nhập email hoặc số điện thoại đã đăng ký');
      return;
    }
    if (!token.trim()) {
      setError('Vui lòng nhập mã xác thực');
      return;
    }
    if (newPassword.length < 6) {
      setError('Mật khẩu mới phải có ít nhất 6 ký tự');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Xác nhận mật khẩu không khớp');
      return;
    }

    setLoading(true);
    try {
      await fetchApi<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: identifier.trim(),
          token: token.trim(),
          newPassword,
        }),
      });
      toast.success('Đặt lại mật khẩu thành công! Vui lòng đăng nhập lại.');
      router.push('/login');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Đặt lại mật khẩu thất bại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md bg-surface-card/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 border border-white/10 shadow-2xl">
      <div className="text-center mb-6">
        <Logo size="lg" showSlogan />
        <h1 className="font-serif text-xl text-white mt-4">Đặt lại mật khẩu</h1>
        <p className="text-white/60 text-xs mt-1">
          Nhập mã xác thực bạn đã nhận cùng mật khẩu mới cho tài khoản Hương Quê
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
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="tenban@example.com hoặc 0901234567"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-white/15 bg-surface-base text-white placeholder-white/30 focus:ring-2 focus:ring-amber-400 focus:border-amber-400 outline-none text-sm transition"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-amber-200/80 mb-1.5">
            Mã xác thực (6 chữ số)
          </label>
          <input
            type="text"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Nhập mã 6 chữ số"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-white/15 bg-surface-base text-white placeholder-white/30 focus:ring-2 focus:ring-amber-400 focus:border-amber-400 outline-none text-sm font-mono tracking-widest transition"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-amber-200/80 mb-1.5">
            Mật khẩu mới
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Tối thiểu 6 ký tự"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-white/15 bg-surface-base text-white placeholder-white/30 focus:ring-2 focus:ring-amber-400 focus:border-amber-400 outline-none text-sm transition"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-amber-200/80 mb-1.5">
            Xác nhận mật khẩu mới
          </label>
          <input
            type="password"
            required
            minLength={6}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Nhập lại mật khẩu mới"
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
          {loading ? 'Đang cập nhật...' : 'Xác nhận đặt lại mật khẩu'}
        </Button>
      </form>

      <div className="mt-7 text-center text-xs text-white/50 border-t border-white/10 pt-5 space-y-2">
        <p>
          Chưa có mã xác thực?{' '}
          <Link
            href="/forgot-password"
            className="font-semibold text-amber-300 hover:text-amber-200 underline ml-1"
          >
            Yêu cầu mã mới
          </Link>
        </p>
        <p>
          <Link
            href="/login"
            className="text-white/60 hover:text-white transition"
          >
            ← Quay lại đăng nhập
          </Link>
        </p>
      </div>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <Card className="w-full max-w-md bg-surface-card/90 backdrop-blur-xl rounded-3xl p-8 border border-white/10 text-center text-white/60 text-sm">
          Đang tải trang đặt lại mật khẩu...
        </Card>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
