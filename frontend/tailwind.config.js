/** @type {import('tailwindcss').Config} */
// Graphics step 1: warm cream / brown / gold / emerald identity.
// Existing token names are kept (dark-bg, accent-terracotta, ...) and only
// their values change, so every screen re-themes without touching logic,
// data, or component structure.
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Warm cream surfaces (token names unchanged for compatibility)
        'dark-bg': '#F2E3BE',
        'dark-bg-alt': '#FFF8E8',
        'dark-card': '#FBF3DE',
        // Gold primary action
        'accent-terracotta': '#D99A2B',
        'accent-terracotta-hover': '#F7C65C',
        'accent-terracotta-dark': '#B9822E',
        // Champagne gold - secondary
        'accent-gold': '#F7C65C',
        'accent-gold-hover': '#FFD98A',
        // Brown text on cream
        'text-primary': '#2B1A0E',
        'text-secondary': '#6B4A2A',
        'text-muted': '#96754E',
        // Status colors
        'status-success': '#0E6B57',
        'status-error': '#C63B2A',
        'status-warning': '#E86A1C',
        'status-info': '#0E6B57',
        // New semantic tokens for upcoming components
        cream: '#F2E3BE',
        'cream-light': '#FFF8E8',
        cocoa: '#2B1A0E',
        'cocoa-soft': '#3B2413',
        gold: '#D99A2B',
        'gold-light': '#F7C65C',
        'gold-deep': '#B9822E',
        emerald: '#0E6B57',
        'emerald-light': '#BFE8CF',
        beige: '#D9C49A',
      },
      fontFamily: {
        arabic: ['Cairo', 'Segoe UI', 'sans-serif'],
        sans: ['Cairo', 'Segoe UI', 'Inter', 'sans-serif'],
      },
      borderRadius: {
        card: '22px',
        btn: '999px',
        input: '16px',
      },
      boxShadow: {
        card: '0 6px 18px rgba(43, 26, 14, 0.14)',
        'card-hover': '0 12px 28px rgba(185, 130, 46, 0.28)',
        btn: '0 4px 0 #8A5A14',
        'btn-active': '0 1px 0 #8A5A14',
      },
      animation: {
        'pulse-terracotta': 'pulse-terracotta 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'slide-in': 'slide-in 0.3s ease-out',
        'fade-in': 'fade-in 0.3s ease-out',
        'bounce-auction': 'bounce-auction 0.6s ease-in-out',
        'card-lift': 'card-lift 0.22s cubic-bezier(.2,.9,.25,1.2)',
        'card-flip': 'card-flip 0.42s cubic-bezier(.2,.9,.25,1.2)',
        'sold-stamp': 'sold-stamp 0.35s cubic-bezier(.2,.9,.25,1.2)',
      },
      keyframes: {
        'pulse-terracotta': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.7' },
        },
        'slide-in': {
          from: { transform: 'translateX(-100%)', opacity: '0' },
          to: { transform: 'translateX(0)', opacity: '1' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'bounce-auction': {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.05)' },
        },
        'card-lift': {
          from: { transform: 'translateY(0)' },
          to: { transform: 'translateY(-4px)' },
        },
        'card-flip': {
          '0%': { transform: 'rotateY(90deg) scale(0.96)', opacity: '0.4' },
          '100%': { transform: 'rotateY(0deg) scale(1)', opacity: '1' },
        },
        'sold-stamp': {
          '0%': { transform: 'rotate(-14deg) scale(1.8)', opacity: '0' },
          '100%': { transform: 'rotate(-14deg) scale(1)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}
