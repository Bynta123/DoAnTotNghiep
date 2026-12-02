import React from 'react';

const BACKDROP_IMAGE_URL =
  'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796123065/amthuc/dishes/hero-restaurant.jpg';

interface AtmosphericBackdropProps {
  /**
   * - auth: nền cho các trang đăng nhập / đăng ký / quên mật khẩu (rõ nét và ấm hơn)
   * - page: nền phụ nhẹ cho các trang khách hàng có nhiều nền tối
   */
  variant?: 'auth' | 'page';
}

export function AtmosphericBackdrop({
  variant = 'page',
}: AtmosphericBackdropProps) {
  const isAuth = variant === 'auth';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
    >
      {/* Ảnh nền không gian nhà hàng sông nước làm mờ nhẹ */}
      <img
        src={BACKDROP_IMAGE_URL}
        alt=""
        className={`w-full h-full object-cover object-center scale-105 ${
          isAuth ? 'blur-[4px] opacity-45' : 'blur-[6px] opacity-25'
        }`}
      />

      {/* Lớp phủ tối ấm giúp chữ và card luôn dễ đọc */}
      <div
        className={
          isAuth
            ? 'absolute inset-0 bg-gradient-to-b from-surface-base/70 via-surface-base/55 to-surface-base/85'
            : 'absolute inset-0 bg-gradient-to-b from-surface-base/82 via-surface-base/78 to-surface-base/92'
        }
      />

      {/* Ánh vàng hổ phách nhẹ mang chất đèn lồng miền Tây */}
      <div
        className={`absolute inset-0 bg-gradient-to-tr ${
          isAuth
            ? 'from-amber-950/35 via-transparent to-stone-950/45'
            : 'from-amber-950/25 via-transparent to-stone-950/35'
        }`}
      />
    </div>
  );
}
