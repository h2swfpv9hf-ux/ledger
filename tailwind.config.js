/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Pure dark monochrome — warm-tinted black
        bg: {
          DEFAULT: '#0A0A0B',
          elevated: '#141416',
          deep: '#000000',
        },
        // Accent = pure white. Primary CTAs become bright + crisp.
        accent: {
          DEFAULT: '#FAFAFA',
          soft: '#E4E4E7',
          deep: '#D4D4D8',
        },
        // Kept for legacy class names — neutral grays
        cyan: {
          glow: '#E4E4E7',
        },
        // Status — desaturated, refined
        success: '#86EFAC',     // soft mint
        danger: '#F87171',      // soft rose
        warning: '#FCD34D',     // soft amber
        muted: '#71717A',
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
      },
      fontSize: {
        'display': ['2.25rem', { lineHeight: '1.05', letterSpacing: '-0.025em', fontWeight: '600' }],
      },
      boxShadow: {
        // Pure white glows — very subtle
        glow: '0 0 40px -12px rgba(255, 255, 255, 0.25)',
        'glow-soft': '0 0 20px -8px rgba(255, 255, 255, 0.12)',
        card: '0 8px 28px -12px rgba(0, 0, 0, 0.6)',
        'inner-line': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.06)',
      },
      backgroundImage: {
        // Accent gradient — neutral whites
        'accent-gradient': 'linear-gradient(135deg, #FAFAFA 0%, #E4E4E7 100%)',
        'accent-radial': 'radial-gradient(circle at 30% 0%, rgba(255,255,255,0.10), transparent 60%)',
        'card-gradient': 'linear-gradient(135deg, rgba(255,255,255,0.030) 0%, rgba(255,255,255,0.005) 100%)',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.4s ease-out',
      },
    },
  },
  plugins: [],
};
