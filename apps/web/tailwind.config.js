/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      // Bảng màu chủ đạo: xanh lá/nước sông, nâu gỗ, vàng mùa lúa
      colors: {
        // Màu nền tối (surface tokens) - thay thế hex hard-code
        surface: {
          base: '#0d0b08',
          card: '#14120e',
          raised: '#181612',
          hover: '#1a1713',
        },
        // Xanh lá sông nước miền Tây
        river: {
          50: '#f0fdf4',
          100: '#dcfce7',
          200: '#bbf7d0',
          300: '#86efac',
          400: '#4ade80',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
          800: '#166534',
          900: '#14532d',
        },
        // Xanh nước - màu sông Cửu Long
        mekong: {
          50: '#ecfeff',
          100: '#cffafe',
          200: '#a5f3fc',
          300: '#67e8f9',
          400: '#22d3ee',
          500: '#06b6d4',
          600: '#0891b2',
          700: '#0e7490',
          800: '#155e75',
          900: '#164e63',
        },
        // Nâu gỗ - màu nhà lá miền Tây
        wood: {
          50: '#fdf8f0',
          100: '#faebd7',
          200: '#f5d5b0',
          300: '#edb87a',
          400: '#e09444',
          500: '#c97c2b',
          600: '#a86020',
          700: '#86491b',
          800: '#6b3c18',
          900: '#59341a',
        },
        // Vàng lúa
        paddy: {
          50: '#fefce8',
          100: '#fef9c3',
          200: '#fef08a',
          300: '#fde047',
          400: '#facc15',
          500: '#eab308',
          600: '#ca8a04',
          700: '#a16207',
          800: '#854d0e',
          900: '#713f12',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'sans-serif'],
        display: ['var(--font-playfair)', 'serif'],
        serif: ['var(--font-cormorant)', 'var(--font-playfair)', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
