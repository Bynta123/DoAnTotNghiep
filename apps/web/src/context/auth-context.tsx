'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ApiError, ensureValidAccessToken, fetchApi } from '../lib/api-client';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl?: string | null;
  role: 'CUSTOMER' | 'ADMIN' | 'CASHIER' | 'KITCHEN' | 'SHIPPER';
}

interface AuthContextType {
  user: UserProfile | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithTokens: (
    accessToken: string,
    refreshToken?: string | null,
  ) => Promise<UserProfile | null>;
  register: (data: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const validToken = await ensureValidAccessToken();
    if (!validToken) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const data = await fetchApi<UserProfile>('/users/me');
      setUser(data);
    } catch (err) {
      // Chỉ xóa phiên khi máy chủ từ chối xác thực (401/403/404), tránh mất phiên do lỗi mạng tạm thời
      if (
        err instanceof ApiError &&
        (err.status === 401 || err.status === 403 || err.status === 404)
      ) {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        setUser(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();

    const handleExpired = () => {
      setUser(null);
      setIsLoading(false);
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'accessToken' || event.key === 'refreshToken') {
        if (!localStorage.getItem('accessToken') && !localStorage.getItem('refreshToken')) {
          setUser(null);
          setIsLoading(false);
        }
      }
    };

    window.addEventListener('auth:expired', handleExpired);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('auth:expired', handleExpired);
      window.removeEventListener('storage', handleStorage);
    };
  }, [refreshProfile]);

  const login = async (email: string, password: string) => {
    const res = await fetchApi<{
      user: UserProfile;
      tokens: { accessToken: string; refreshToken: string };
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    localStorage.setItem('accessToken', res.tokens.accessToken);
    localStorage.setItem('refreshToken', res.tokens.refreshToken);
    setUser(res.user);
  };

  const loginWithTokens = useCallback(
    async (
      accessToken: string,
      refreshToken?: string | null,
    ): Promise<UserProfile | null> => {
      localStorage.setItem('accessToken', accessToken);
      if (refreshToken) {
        localStorage.setItem('refreshToken', refreshToken);
      }

      try {
        const profile = await fetchApi<UserProfile>('/users/me');
        setUser(profile);
        setIsLoading(false);
        return profile;
      } catch {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        setUser(null);
        setIsLoading(false);
        return null;
      }
    },
    [],
  );

  const register = async (data: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
  }) => {
    const res = await fetchApi<{
      user: UserProfile;
      tokens: { accessToken: string; refreshToken: string };
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });

    localStorage.setItem('accessToken', res.tokens.accessToken);
    localStorage.setItem('refreshToken', res.tokens.refreshToken);
    setUser(res.user);
  };

  const logout = async () => {
    try {
      const validToken = await ensureValidAccessToken();
      if (validToken) {
        await fetchApi('/auth/logout', { method: 'POST' });
      }
    } catch {
      // Bỏ qua lỗi server khi logout
    } finally {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        loginWithTokens,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
