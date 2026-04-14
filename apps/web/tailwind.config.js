/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#C85C38',
          dark: '#A0451F',
          light: '#F9EDE8',
        },
        secondary: {
          DEFAULT: '#1B4F6B',
          dark: '#0F3347',
          light: '#E8F2F7',
        },
        accent: '#F5A623',
      },
      fontFamily: {
        sans: ['Sora', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
}
