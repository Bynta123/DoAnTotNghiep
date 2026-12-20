'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { Logo } from '../../../components/logo';
import { Button } from '../../../components/ui/button';
import { Card } from '../../../components/ui/card';
import { useToast } from '../../../components/ui/toast';
import { fetchApi } from '../../../lib/api-client';

interface ForgotResponse {
  message: string;
  resetToken?: string;
  maskedTarget?: string;
  deliveryChannel?: 'EMAIL' | 'DEMO';
  expiresInMinutes?: number;
}

export default function ForgotPasswordPage() {
  const router = useRouter();
  const toast = useToast();

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [identifier, setIdentifier] = useState('');
  const [token, setToken] = useState('');
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [deliveryChannel, setDeliveryChannel] = useState<'EMAIL' | 'DEMO' | null>(null);
  const [maskedTarget, setMaskedTarget] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetchApi<ForgotResponse>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: identifier.trim() }),
      });
      setDemoCode(res.resetToken ?? null);
      setDeliveryChannel(res.deliveryChannel ?? (res.resetToken ? 'DEMO' : 'EMAIL'));
      setMaskedTarget(res.maskedTarget ?? identifier.trim());
      setStep('reset');
      toast.success(
        res.deliveryChannel === 'EMAIL' || !res.resetToken
          ? `Đã gửi mã xác thực về email ${res.maskedTarget ?? ''}`
          : 'Đã tạo mã xác thực đặt lại mật khẩu',
      );
    } catch (err: any) {
      setError(err instanceof Error ? err.message : 'Không thể gửi yêu cầu lúc này');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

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
    } catch (err: any) {
      setError(err instanceof Error ? err.message : 'Đặt lại mật khẩu thất bại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md bg-surface-card/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 border border-white/10 shadow-2xl">
      <div className="text-center mb-6">
        <Logo size="lg" showSlogan />
        <h1 className="font-serif text-xl text-white mt-4">Khôi phục mật khẩu</h1>
        <p className="text-white/60 text-xs mt-1">
          {step === 'request'
            ? 'Nhập email hoặc số điện thoại đã đăng ký để nhận mã xác thực qua Gmail'
            : deliveryChannel === 'EMAIL'
              ? `Nhập mã 6 chữ số đã gửi về email ${maskedTarget ?? ''}`
              : `Nhập mã xác thực cho tài khoản ${maskedTarget ?? ''}`}
        </p>
      </div>

      {/* Stepper */}
      <div className="flex items-center justify-center gap-3 mb-6 text-xs">
        <span
          className={`px-3 py-1 rounded-full font-semibold ${
            step === 'request'
              ? 'bg-amber-400 text-gray-950'
              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
          }`}
        >
          1. Xác minh tài khoản
        </span>
        <span className="text-white/30">→</span>
        <span
          className={`px-3 py-1 rounded-full font-semibold ${
            step === 'reset'
              ? 'bg-amber-400 text-gray-950'
              : 'bg-white/5 text-white/40 border border-white/10'
          }`}
        >
          2. Mật khẩu mới
        </span>
      </div>

      {error && (
        <div
          className="mb-5 p-3.5 bg-red-950/60 border border-red-500/30 text-red-200 text-xs rounded-xl"
          role="alert"
        >
          {error}
        </div>
      )}

      {step === 'request' ? (
        <form onSubmit={handleRequestCode} className="space-y-4">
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
              autoFocus
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            className="w-full mt-2"
          >
            {loading ? 'Đang kiểm tra...' : 'Nhận mã xác thực'}
          </Button>

          <p className="text-center text-xs text-white/55 pt-1">
            Đã có mã xác thực?{' '}
            <Link
              href={
                identifier.trim()
                  ? `/reset-password?email=${encodeURIComponent(identifier.trim())}`
                  : '/reset-password'
              }
              className="text-amber-300 hover:text-amber-200 underline font-medium"
            >
              Chuyển đến trang đặt lại mật khẩu →
            </Link>
          </p>
        </form>
      ) : (
        <form onSubmit={handleResetPassword} className="space-y-4">
          {deliveryChannel === 'EMAIL' && !demoCode && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-xs text-emerald-200 space-y-1">
              <p className="font-semibold text-emerald-300">
                ✉️ Đã gửi mã OTP về Gmail ({maskedTarget})
              </p>
              <p className="text-emerald-100/80">
                Vui lòng kiểm tra Hộp thư đến (hoặc mục Thư rác / Spam). Mã có hiệu lực trong 15 phút.
              </p>
            </div>
          )}

          {demoCode && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-amber-200 font-semibold">
                  🔑 Mã xác thực của bạn (hạn 15 phút):
                </span>
                <button
                  type="button"
                  onClick={() => setToken(demoCode)}
                  className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-gray-950 font-bold text-[11px] transition"
                >
                  Điền nhanh
                </button>
              </div>
              <p className="font-mono text-2xl font-black tracking-[0.25em] text-amber-300 text-center py-1">
                {demoCode}
              </p>
              <div className="text-center pt-1">
                <Link
                  href={`/reset-password?email=${encodeURIComponent(identifier.trim())}&token=${encodeURIComponent(demoCode)}`}
                  className="text-[11px] text-amber-200 hover:text-amber-100 underline"
                >
                  Mở trang đặt lại mật khẩu riêng →
                </Link>
              </div>
            </div>
          )}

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
              autoFocus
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
            {loading ? 'Đang cập nhật...' : 'Đặt lại mật khẩu'}
          </Button>

          <button
            type="button"
            onClick={() => {
              setStep('request');
              setError(null);
            }}
            className="w-full text-center text-xs text-white/50 hover:text-amber-300 transition pt-1"
          >
            ← Nhập lại email / số điện thoại khác
          </button>
        </form>
      )}

      <div className="mt-8 text-center text-xs text-white/50 border-t border-white/10 pt-5">
        Đã nhớ mật khẩu?{' '}
        <Link
          href="/login"
          className="font-semibold text-amber-300 hover:text-amber-200 underline ml-1"
        >
          Quay lại đăng nhập
        </Link>
      </div>
    </Card>
  );
}
