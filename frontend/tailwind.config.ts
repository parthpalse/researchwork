/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      keyframes: {
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%, 60%': { transform: 'translateX(-8px)' },
          '40%, 80%': { transform: 'translateX(8px)' },
        },
        aura: {
          '0%, 100%': { transform: 'scale(0.92)', opacity: '0.75' },
          '50%': { transform: 'scale(1.08)', opacity: '1' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        twinkle: {
          '0%, 100%': { transform: 'scale(0.6)', opacity: '0.2' },
          '50%': { transform: 'scale(1.15)', opacity: '1' },
        },
        burst: {
          '0%': { transform: 'scale(0.3)', opacity: '0.9' },
          '100%': { transform: 'scale(2.2)', opacity: '0' },
        },
        powerup: {
          '0%': { transform: 'scale(1) rotate(0deg)' },
          '20%': { transform: 'scale(0.85) rotate(-6deg)' },
          '40%': { transform: 'scale(1.2) rotate(6deg)' },
          '60%': { transform: 'scale(0.95) rotate(-3deg)' },
          '100%': { transform: 'scale(1) rotate(0deg)' },
        },
        pop: {
          '0%': { transform: 'scale(0.6)', opacity: '0' },
          '70%': { transform: 'scale(1.1)', opacity: '1' },
          '100%': { transform: 'scale(1)' },
        },
      },
      animation: {
        pop: 'pop 0.5s ease-out both',
        aura: 'aura 1.6s ease-in-out infinite',
        'spin-slow': 'spin 6s linear infinite',
        float: 'float 3s ease-in-out infinite',
        twinkle: 'twinkle 1.2s ease-in-out infinite',
        burst: 'burst 1s ease-out both',
        powerup: 'powerup 0.9s ease-in-out both',
      },
      colors: {
        brand: {
          50: '#f0fdf4',
          100: '#dcfce7',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
        },
      },
    },
  },
  plugins: [],
}
