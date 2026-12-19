import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        kx: {
          bg: '#0C0D10',
          surface: '#14161B',
          'surface-hover': '#1A1D24',
          'surface-elevated': '#1C1F26',
          border: '#23262E',
          'border-strong': '#303440',
          accent: '#FF4B2B',
          'accent-hover': '#FF6145',
          'accent-muted': 'rgba(255, 75, 43, 0.14)',
          text: '#E8EAED',
          muted: '#8A8F98',
          subtle: '#5E6470',
          success: '#3DDC84',
          'success-muted': 'rgba(61, 220, 132, 0.14)',
          warning: '#FFB020',
          'warning-muted': 'rgba(255, 176, 32, 0.14)',
          danger: '#FF4757',
          'danger-muted': 'rgba(255, 71, 87, 0.14)',
        },
      },
      borderRadius: {
        kx: '10px',
      },
    },
  },
  plugins: [],
};

export default config;
