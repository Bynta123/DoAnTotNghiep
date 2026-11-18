/** @type {import('next').NextConfig} */
const nextConfig = {
  // Cho phép tải ảnh từ API server local
  images: {
    remotePatterns: [
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '3001',
        pathname: '/uploads/**',
      },
    ],
  },
};

module.exports = nextConfig;
