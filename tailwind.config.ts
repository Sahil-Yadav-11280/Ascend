import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-body)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        flicker: {
          '0%, 100%': { transform: 'scale(1) rotate(-2deg)', filter: 'drop-shadow(0 0 6px rgba(251,146,60,.8))' },
          '50%': { transform: 'scale(1.12) rotate(2deg)', filter: 'drop-shadow(0 0 16px rgba(251,191,36,.95))' },
        },
        sheen: {
          '0%': { transform: 'translateX(-120%)' },
          '100%': { transform: 'translateX(320%)' },
        },
      },
      animation: {
        flicker: 'flicker 1.6s ease-in-out infinite',
        sheen: 'sheen 2.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
export default config;
