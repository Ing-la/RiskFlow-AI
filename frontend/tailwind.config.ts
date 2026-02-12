import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{js,ts,jsx,tsx,mdx}', './components/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        rf: {
          accent: '#06B6D4',
          'accent-light': '#22D3EE',
          primary: '#3B82F6',
          surface: '#F1F5F9',
          muted: '#64748B',
        },
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Consolas', 'monospace'],
      },
      boxShadow: {
        'rf-card': '0 1px 3px 0 rgb(0 0 0 / 0.04), 0 1px 2px -1px rgb(0 0 0 / 0.04)',
        'rf-card-hover': '0 4px 6px -1px rgb(0 0 0 / 0.06), 0 2px 4px -2px rgb(0 0 0 / 0.04)',
        'rf-glow': '0 0 0 1px rgba(6 182 212 / 0.2), 0 0 24px -4px rgba(6 182 212 / 0.2)',
        'rf-glow-strong': '0 0 0 1px rgba(6 182 212 / 0.35), 0 0 32px -4px rgba(6 182 212 / 0.3)',
      },
      animation: {
        'rf-pulse': 'rf-pulse-ring 2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
