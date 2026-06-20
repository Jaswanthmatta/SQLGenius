/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        dark: {
          950: '#02000a',
          900: '#070518',
          800: '#0d0b28',
          700: '#15123d',
          600: '#1d1952',
          500: '#2b2675',
        },
        brand: {
          pink: '#ec4899',
          purple: '#8b5cf6',
          blue: '#3b82f6',
          teal: '#0ea5e9',
        }
      },
      animation: {
        'pulse-slow': 'pulse-slow 6s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'glow-slow': 'glow-slow 4s ease-in-out infinite alternate',
      },
      keyframes: {
        'pulse-slow': {
          '0%, 100%': { opacity: '0.8' },
          '50%': { opacity: '0.4' },
        },
        'glow-slow': {
          '0%': { 'box-shadow': '0 0 15px rgba(139, 92, 246, 0.1)' },
          '100%': { 'box-shadow': '0 0 30px rgba(139, 92, 246, 0.3)' },
        }
      }
    },
  },
  plugins: [],
}
