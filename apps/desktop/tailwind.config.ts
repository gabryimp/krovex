import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        kx: {
          bg: '#08090C',
          surface: '#111318',
          'surface-hover': '#171A22',
          'surface-elevated': '#1A1E27',
          border: '#1F232D',
          'border-strong': '#2D3240',
          accent: 'rgb(var(--kx-accent-rgb) / <alpha-value>)',
          'accent-hover': 'rgb(var(--kx-accent-hover-rgb) / <alpha-value>)',
          'accent-muted': 'rgb(var(--kx-accent-rgb) / 0.14)',
          text: '#ECEEF2',
          muted: '#8B919E',
          subtle: '#5D6370',
          success: '#3DDC84',
          'success-muted': 'rgba(61, 220, 132, 0.14)',
          warning: '#FFB020',
          'warning-muted': 'rgba(255, 176, 32, 0.14)',
          danger: '#FF4757',
          'danger-muted': 'rgba(255, 71, 87, 0.14)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        kx: '10px',
      },
      boxShadow: {
        'kx-card': '0 10px 30px -10px rgba(0, 0, 0, 0.65), inset 0 1px 0 0 rgba(255, 255, 255, 0.04)',
        'kx-modal': '0 24px 60px -12px rgba(0, 0, 0, 0.85), inset 0 1px 0 0 rgba(255, 255, 255, 0.06)',
        'kx-accent': '0 0 28px -4px rgb(var(--kx-accent-rgb) / 0.52)',
        'kx-accent-sm': '0 0 16px -3px rgb(var(--kx-accent-rgb) / 0.42)',
        'kx-success': '0 0 24px -4px rgba(61, 220, 132, 0.45)',
      },
      transitionTimingFunction: {
        kx: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};

export default config;
