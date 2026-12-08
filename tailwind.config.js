/** Token semántico respaldado por una variable CSS (ver `:root` en src/index.css). */
const token = (name) => `rgb(var(--color-${name}) / <alpha-value>)`

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Tokens semánticos: cambian de valor con el tema, no en el marcado.
        canvas: token('canvas'),
        surface: {
          DEFAULT: token('surface'),
          muted: token('surface-muted'),
          raised: token('surface-raised'),
        },
        content: {
          DEFAULT: token('content'),
          muted: token('content-muted'),
          subtle: token('content-subtle'),
        },
        line: {
          DEFAULT: token('line'),
          strong: token('line-strong'),
        },
        brand: {
          subtle: token('brand-subtle'),
          strong: token('brand-strong'),
        },
        link: token('link'),
        // Superficies de juego: arena y césped, con su variante suave para fondos.
        playa: { DEFAULT: token('playa'), subtle: token('playa-subtle') },
        cesped: { DEFAULT: token('cesped'), subtle: token('cesped-subtle') },
        // Medallas del podio.
        gold: { DEFAULT: token('gold'), subtle: token('gold-subtle') },
        silver: { DEFAULT: token('silver'), subtle: token('silver-subtle') },
        bronze: { DEFAULT: token('bronze'), subtle: token('bronze-subtle') },
        // Estados y variaciones de posición.
        up: token('up'),
        down: token('down'),
        success: { DEFAULT: token('success'), subtle: token('success-subtle') },
        warning: { DEFAULT: token('warning'), subtle: token('warning-subtle') },
        danger: { DEFAULT: token('danger'), subtle: token('danger-subtle') },
        primary: {
          50: '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          800: '#3730a3',
          900: '#312e81',
          950: '#1e1b4b',
        },
        secondary: {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
          950: '#020617',
        },
        accent: {
          50: '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#f97316',
          600: '#ea580c',
          700: '#c2410c',
          800: '#9a3412',
          900: '#7c2d12',
          950: '#431407',
        }
      },
      fontFamily: {
        display: ['"Space Grotesk Variable"', 'system-ui', 'sans-serif'],
        sans: ['"DM Sans Variable"', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        // Escala display fluida para héroes y cifras protagonistas.
        'display-sm': ['clamp(1.75rem, 1.4rem + 1.4vw, 2.25rem)', { lineHeight: '1.08', letterSpacing: '-0.025em' }],
        'display-md': ['clamp(2.125rem, 1.6rem + 2.2vw, 3rem)', { lineHeight: '1.04', letterSpacing: '-0.03em' }],
        'display-lg': ['clamp(2.75rem, 1.9rem + 3.6vw, 4.75rem)', { lineHeight: '0.98', letterSpacing: '-0.035em' }],
        eyebrow: ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.14em' }],
      },
      borderRadius: {
        control: '0.75rem',
        card: '1.25rem',
      },
      boxShadow: {
        // Sombras suaves con tinte índigo: elevan sin ensuciar.
        raised: '0 1px 2px rgb(30 27 75 / 0.04), 0 4px 16px -4px rgb(30 27 75 / 0.08)',
        lifted: '0 2px 4px rgb(30 27 75 / 0.05), 0 16px 40px -12px rgb(30 27 75 / 0.18)',
        overlay: '0 24px 64px -16px rgb(15 23 42 / 0.35), 0 2px 8px rgb(15 23 42 / 0.08)',
        'inner-line': 'inset 0 1px 0 0 rgb(255 255 255 / 0.08)',
      },
      transitionTimingFunction: {
        'out-expo': 'cubic-bezier(0.16, 1, 0.3, 1)',
        'out-quart': 'cubic-bezier(0.25, 1, 0.5, 1)',
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'bounce-gentle': 'bounceGentle 2s infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        bounceGentle: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-5px)' },
        },
      },
    },
  },
  plugins: [],
}
