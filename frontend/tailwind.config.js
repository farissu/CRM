/** @type {import('tailwindcss').Config} */
const colors = require('tailwindcss/colors');

// Waku design tokens. Surfaces are a neutral graphite ramp so the content
// (conversations, charts) carries the color; the brand blue-gray is the one accent.
const ACCENT = '#597ea3';
const ACCENT_STRONG = '#416180'; // accent as a fill under white text, or as text on white (≥ 4.5:1)

module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        // Tailwind's gray is tinted blue; every gray-* in the app becomes graphite.
        gray: colors.neutral,
        ink: {
          DEFAULT: '#171717',
          2: '#525252',
          3: '#737373',
        },
        surface: {
          page: '#fafafa',
          card: '#ffffff',
          raised: '#f4f4f5',
        },
        line: '#ebebeb',
        // Biru Senja: deep blue → brand blue → sky, with a peach accent for highlights.
        accent: {
          DEFAULT: ACCENT,
          strong: ACCENT_STRONG,
          deep: '#2f4a66',
          light: '#8db6dc',
          soft: '#eaf2fa',
        },
        warm: '#f2a07b',
        saas: {
          50: '#eef3f8',
          100: '#eef3f8',
          200: '#d9e3ee',
          300: '#b9cadb',
          400: '#94bce3',
          500: ACCENT,
          600: ACCENT,
          700: ACCENT_STRONG,
          800: '#33506b',
          900: '#1f3346',
          // Legacy aliases, kept so any remaining usage resolves to the new system.
          'primary-blue': ACCENT_STRONG,
          'secondary-blue': ACCENT,
          'accent-blue': ACCENT,
          'sidebar-blue': '#ffffff',
          bg: '#fafafa',
          'chat-user': '#ffffff',
          'chat-agent': '#ffffff',
          'text-primary': '#171717',
          border: '#ebebeb',
        },
        whatsapp: {
          green: '#25D366',
          'green-dark': '#128C7E',
          teal: '#075E54',
          'light-bg': '#ECE5DD',
          'bubble-out': '#DCF8C6',
          'bubble-in': '#FFFFFF',
        },
      },
      boxShadow: {
        // Neutral, small. Cards rely on a hairline; only floating layers get real depth.
        soft: '0 1px 2px rgba(0, 0, 0, 0.04)',
        'soft-sm': '0 1px 2px rgba(0, 0, 0, 0.04)',
        'soft-lg': '0 8px 24px rgba(0, 0, 0, 0.08)',
        float: '0 8px 24px rgba(0, 0, 0, 0.08)',
      },
      // Gradients live only in these few places: login, nav rail, primary buttons,
      // agent chat bubbles, the one featured KPI card, and avatars.
      backgroundImage: {
        'grad-brand': 'linear-gradient(135deg, #2f4a66 0%, #597ea3 55%, #8db6dc 100%)',
        'grad-rail': 'linear-gradient(180deg, #2f4a66 0%, #4b6f96 100%)',
        // Darker stops so white text keeps ≥ 4.5:1 on buttons and bubbles.
        'grad-button': 'linear-gradient(135deg, #2f4a66 0%, #4a6f96 100%)',
        'grad-bubble': 'linear-gradient(135deg, #34557a 0%, #4f78a3 100%)',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      transitionDuration: {
        DEFAULT: '150ms',
      },
    },
  },
  plugins: [],
};
