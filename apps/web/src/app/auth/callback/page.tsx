'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Logo } from '../../../components/logo';
import { useAuth } from '../../../context/auth-context';
import { useToast } from '../../../components/ui/toast';

export default function AuthCallbackPage() {
  const router = useRouter();
  const { loginWithTokens } = useAuth();
  const toast = useToast();
  const [statusText, setStatusText] = useState('Đang hoàn tất đăng nhập Google...');
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    let active = true;

    async function completeOAuth() {
      const params = new URLSearchParams(window.location.search);
      const token = params.get('token');
      const refreshToken = params.get('refreshToken');
      const error = params.get('error');

      // Xóa ngay token khỏi thanh địa chỉ để bảo mật
      window.history.replaceState({}, '', '/auth/callback');

      if (error || !token) {
        router.replace(`/login?error=${encodeURIComponent(error || 'google_failed')}`);
        return;
      }

      const profile = await loginWithTokens(token, refreshToken);
      if (!active) return;

      if (!profile) {
        router.replace('/login?error=google_failed');
        return;
      }

      setStatusText(`Chào mừng ${profile.fullName}! Đang chuyển hướng...`);
      toast.success(`Đăng nhập thành công! Chào ${profile.fullName}`);

      switch (profile.role) {
        case 'ADMIN':
          router.replace('/admin');
          break;
        case 'KITCHEN':
          router.replace('/admin/kitchen');
          break;
        case 'CASHIER':
          router.replace('/admin/orders');
          break;
        case 'SHIPPER':
          router.replace('/shipper');
          break;
        default:
          router.replace('/');
          break;
      }
    }

    completeOAuth();

    return () => {
      active = false;
    };
  }, [loginWithTokens, router, toast]);

  return (
    <div className="min-h-screen bg-surface-base text-white flex items-center justify-center p-6">
      <div className="w-full max-w-sm bg-surface-card border border-white/10 rounded-3xl p-8 text-center shadow-2xl space-y-5">
        <div className="flex justify-center">
          <Logo size="md" />
        </div>
        <div className="flex justify-center">
          <span className="w-9 h-9 border-2 border-white/15 border-t-amber-400 rounded-full animate-spin" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-amber-100">{statusText}</p>
          <p className="text-xs text-white/50">Vui lòng đợi trong giây lát...</p>
        </div>
      </div>
    </div>
  );
}
