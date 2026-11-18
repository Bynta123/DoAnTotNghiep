// Cấu hình thông tin nhà hàng - đọc từ đây, không gõ cứng trong JSX
export const SITE_CONFIG = {
  name: 'Hương Quê',
  slogan: 'Ẩm thực sông nước Cửu Long',
  description:
    'Trải nghiệm hương vị miền Tây chính gốc – nơi mỗi món ăn kể một câu chuyện về đất và người sông nước.',
  phone: '0901.111.111',
  phoneHref: 'tel:0901111111',
  address: 'Ninh Kiều, Cần Thơ, Việt Nam',
  hours: 'Thứ 2 – Chủ nhật: 10:00 – 22:00',
  email: 'huongque@example.com',
  socials: {
    facebook: '#',
    instagram: '#',
  },
  copyrightYear: 2026,
} as const;

