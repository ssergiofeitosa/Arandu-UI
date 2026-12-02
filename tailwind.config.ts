import type { Config } from 'tailwindcss'
import tailwindcssAnimate from 'tailwindcss-animate'

const withOpacity = (variable: string) =>
  `color-mix(in oklch, var(${variable}) calc(<alpha-value> * 100%), transparent)`

const config: Config = {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-body)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-outlier)', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        xs: 'var(--radius)',
        DEFAULT: 'var(--radius)',
        sm: 'calc(var(--radius) * 1.5)',
        md: 'calc(var(--radius) * 2.5)',
        lg: 'var(--radius-card)',
        field: 'var(--field-radius)',
      },
      colors: {
        /* Semantic Tokens mapped to Hallmark Ink */
        paper: withOpacity('--color-paper'),
        'paper-2': withOpacity('--color-paper-2'),
        'paper-3': withOpacity('--color-paper-3'),
        ink: withOpacity('--color-ink'),
        'ink-2': withOpacity('--color-ink-2'),
        rule: withOpacity('--color-rule'),
        'rule-2': withOpacity('--color-rule-2'),
        'accent-soft': withOpacity('--color-accent-soft'),
        'accent-soft-ink': withOpacity('--color-accent-soft-ink'),

        background: withOpacity('--background'),
        foreground: withOpacity('--foreground'),
        muted: withOpacity('--muted'),
        border: withOpacity('--border'),
        separator: withOpacity('--separator'),
        focus: withOpacity('--focus'),
        scrollbar: withOpacity('--scrollbar'),
        accent: {
          DEFAULT: withOpacity('--accent'),
          foreground: withOpacity('--accent-foreground'),
        },
        default: {
          DEFAULT: withOpacity('--default'),
          foreground: withOpacity('--default-foreground'),
        },
        surface: {
          DEFAULT: withOpacity('--surface'),
          foreground: withOpacity('--surface-foreground'),
          secondary: withOpacity('--surface-secondary'),
          'secondary-foreground': withOpacity('--surface-secondary-foreground'),
          tertiary: withOpacity('--surface-tertiary'),
          'tertiary-foreground': withOpacity('--surface-tertiary-foreground'),
        },
        overlay: {
          DEFAULT: withOpacity('--overlay'),
          foreground: withOpacity('--overlay-foreground'),
        },
        segment: {
          DEFAULT: withOpacity('--segment'),
          foreground: withOpacity('--segment-foreground'),
        },
        field: {
          background: withOpacity('--field-background'),
          border: 'var(--field-border)',
          foreground: withOpacity('--field-foreground'),
          placeholder: withOpacity('--field-placeholder'),
        },
        success: {
          DEFAULT: withOpacity('--success'),
          foreground: withOpacity('--success-foreground'),
        },
        warning: {
          DEFAULT: withOpacity('--warning'),
          foreground: withOpacity('--warning-foreground'),
        },
        danger: {
          DEFAULT: withOpacity('--danger'),
          foreground: withOpacity('--danger-foreground'),
        },
        info: {
          DEFAULT: withOpacity('--info'),
          foreground: withOpacity('--info-foreground'),
        },

        /* Unified App Palette Utilities synced to Ink (hueless ink + chromatic teal + soft teal pill + error) */
        'light-green': {
          50: '#f1faf9',
          100: '#dff4f2',
          200: '#c7ebe7',
          300: '#a8ded8',
          400: '#7cc7bf',
          500: '#49a89f',
          600: '#2d8880',
          700: '#216b65',
          800: '#1b534f',
          900: '#16423f',
          950: '#0a2624',
          DEFAULT: '#d9f2ef',
        },
        watermelon: {
          50: '#fdf2f1',
          100: '#fbe3e0',
          200: '#f7c8c3',
          300: '#f0a299',
          400: '#e56f63',
          500: '#c9382b',
          600: '#b32c20',
          700: '#94231a',
          800: '#7a1f18',
          900: '#651d17',
          950: '#360c08',
          DEFAULT: '#c9382b',
        },
        'shadow-grey': {
          50: '#f7f7f7',
          100: '#ededed',
          200: '#dcdcdc',
          300: '#c2c2c2',
          400: '#9c9c9c',
          500: '#737373',
          600: '#555555',
          700: '#404040',
          800: '#2e2e2e',
          900: '#1e1e1e',
          950: '#121212',
          DEFAULT: '#1e1e1e',
        },
        'brilliant-azure': {
          50: '#eff9f8',
          100: '#d9f1ef',
          200: '#b6e3df',
          300: '#84cfc9',
          400: '#4fb3ac',
          500: '#29968e',
          600: '#1c7a73',
          700: '#17615c',
          800: '#154d4a',
          900: '#133f3d',
          950: '#0a2423',
          DEFAULT: '#1c7a73',
        },
        'peach-fuzz': {
          50: '#f9f9f8',
          100: '#f2f2f0',
          200: '#e5e5e2',
          300: '#d4d4cf',
          400: '#b8b8b1',
          500: '#9a9a92',
          600: '#7a7a72',
          700: '#606059',
          800: '#4a4a45',
          900: '#373733',
          950: '#1f1f1c',
          DEFAULT: '#ededeb',
        },
      },
    },
  },
  plugins: [tailwindcssAnimate],
}

export default config
