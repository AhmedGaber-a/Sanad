import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        sanad: {
          navy: '#23364D',
          blue: '#344B63',
          'blue-soft': '#EEF3F8',
          beige: '#F8F5F1',
          bg: '#F7F8FA',
          surface: '#FFFFFF',
          silver: '#E5EAF0',
          orange: '#E8894D',
          'orange-dark': '#D4753A',
          'orange-soft': '#F5E5DA',
          success: '#5F927A',
          warning: '#D5A04F',
          error: '#C96C6C',
        },
        brand: {
          orange: '#E8894D',
          'orange-dark': '#D4753A',
          'orange-soft': '#F5E5DA',
          blue: '#344B63',
          'blue-light': '#4A6582',
          teal: '#5F927A',
          navy: '#23364D',
        },
        bg: {
          cream: '#F8F5F1',
          soft: '#F7F8FA',
          card: '#FFFFFF',
          'card-warm': '#EEF3F8',
          dark: '#23364D',
        },
        border: {
          silver: '#E5EAF0',
        },
        text: {
          primary: '#263445',
          body: '#687789',
          muted: '#8A96A4',
        },
        meeting: {
          bg: '#16202C',
          panel: '#1E2B3B',
          surface: '#23364D',
          accent: '#E8894D',
        },
      },
      fontFamily: {
        sans: ['var(--font-ibm-arabic)', 'var(--font-jakarta)', 'sans-serif'],
        kufi: ['var(--font-kufi)', 'var(--font-ibm-arabic)', 'sans-serif'],
        display: ['var(--font-kufi)', 'var(--font-jakarta)', 'sans-serif'],
      },
      borderRadius: {
        xl: '0.75rem',
        '2xl': '1rem',
        '3xl': '1.25rem',
      },
      boxShadow: {
        sanad: '0 2px 12px -4px rgba(35, 54, 77, 0.06)',
        'sanad-lg': '0 10px 28px -10px rgba(35, 54, 77, 0.10)',
      },
    },
  },
  plugins: [],
}
export default config
