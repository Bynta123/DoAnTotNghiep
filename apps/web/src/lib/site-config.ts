// Cấu hình thông tin nhà hàng - đọc từ đây, không gõ cứng trong JSX
export const SITE_CONFIG = {
  name: 'Hương Quê',
  slogan: 'Ẩm thực sông nước Cửu Long',
  description:
    'Trải nghiệm hương vị miền Tây chính gốc – nơi mỗi món ăn kể một câu chuyện về đất và người sông nước.',
  phone: '0399512979',
  phoneHref: 'tel:0399512979',
  address: 'Ninh Kiều, Cần Thơ, Việt Nam',
  hours: 'Thứ 2 – Chủ nhật: 10:00 – 22:00',
  email: 'levietthanh13579@gmail.com',
  socials: {
    facebook: '#',
    instagram: '#',
  },
  copyrightYear: 2026,
} as const;

