/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        display: ['Montserrat', 'sans-serif'],
        sans: ['Poppins', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        lime: {
          brand: '#B8FF00',
          hover: '#A6E600',
        },
        alabaster: {
          canvas: '#FAF8F5',
          card: '#FFFFFF',
          border: '#E2E4E9',
          text: '#0F172A',
          muted: '#475569',
        },
        obsidian: {
          canvas: '#0B0C0E',
          card: '#131519',
          border: '#242832',
          text: '#F8FAFC',
          muted: '#94A3B8',
        },
      },
      borderWidth: {
        1.5: '1.5px',
      },
    },
  },
  plugins: [],
};
