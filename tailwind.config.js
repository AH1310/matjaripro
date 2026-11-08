/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        navy: { 950: '#06132b', 900: '#0a1f44', 800: '#0f2c5e', 700: '#143a7a' },
        brand: { 50: '#eff6ff', 100: '#dbeafe', 500: '#2563eb', 600: '#1d6fe0', 700: '#1558b8' },
      },
      fontFamily: { sans: ['Cairo', 'Tajawal', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
}
