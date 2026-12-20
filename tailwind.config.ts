import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: {
          white: '#FFFFFF',
          frost: '#F4F7FB',
          mist: '#EAF0F8',
        },
        navy: {
          deep: '#0B192C',
          elegant: '#162A47',
          muted: '#3B4F6B',
          slate: '#647792',
        },
        champagne: {
          DEFAULT: '#C8B288',
          light: '#E3D4B7',
          dark: '#9F8A61',
          glow: 'rgba(200, 178, 136, 0.24)',
        },
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          'Inter',
          'system-ui',
          'sans-serif',
        ],
        mono: [
          '"SF Mono"',
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'monospace',
        ],
      },
      borderRadius: {
        '2xl': '1.25rem',
        '3xl': '1.75rem',
        '4xl': '2.25rem',
      },
      boxShadow: {
        'liquid-glass': '0 12px 40px rgba(11, 25, 44, 0.08)',
        'liquid-elevated': '0 20px 60px rgba(11, 25, 44, 0.14)',
        'liquid-inset': 'inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 12px 40px rgba(11, 25, 44, 0.08)',
        'card-3d': '0 24px 64px -12px rgba(11, 25, 44, 0.22), 0 4px 16px rgba(11, 25, 44, 0.08)',
      },
      backgroundImage: {
        'studio-aura':
          'radial-gradient(circle at 12% 14%, rgba(200, 178, 136, 0.16), transparent 42%), radial-gradient(circle at 86% 16%, rgba(22, 42, 71, 0.08), transparent 46%), radial-gradient(circle at 52% 88%, rgba(200, 178, 136, 0.10), transparent 48%), linear-gradient(160deg, #FFFFFF 0%, #F4F7FB 55%, #EEF3FA 100%)',
      },
    },
  },
  plugins: [],
};

export default config;
