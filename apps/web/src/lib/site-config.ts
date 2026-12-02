// Cấu hình thông tin nhà hàng - đọc từ đây, không gõ cứng trong JSX
const RESTAURANT_ADDRESS =
  '106 Hai Bà Trưng, Phường Tân An, Quận Ninh Kiều, TP. Cần Thơ';

export const SITE_CONFIG = {
  name: 'Hương Quê',
  slogan: 'Ẩm thực sông nước Cửu Long',
  description:
    'Trải nghiệm hương vị miền Tây chính gốc – nơi mỗi món ăn kể một câu chuyện về tình đất và tình người sông nước.',
  phone: '0399512979',
  phoneHref: 'tel:0399512979',
  address: RESTAURANT_ADDRESS,
  mapsDirectionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${RESTAURANT_ADDRESS}, Việt Nam`,
  )}`,
  hours: 'Thứ 2 – Chủ nhật: 10:00 – 22:00',
  email: 'levietthanh13579@gmail.com',
  socials: {
    facebook: '#',
    instagram: '#',
  },
  copyrightYear: 2026,
} as const;

