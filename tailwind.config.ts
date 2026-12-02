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
          navy: '#101D35',
          blue: '#123F78',
          'blue-soft': '#EAF0FA',
          bg: '#F4F7FC',
          surface: '#FFFFFF',
          silver: '#D9DEE7',
          orange: '#F97316',
          'orange-dark': '#EA6C0A',
        },
        brand: {
          orange: '#F97316',
          'orange-dark': '#EA6C0A',
          blue: '#123F78',
          'blue-light': '#1E5296',
          teal: '#0D9488',
          navy: '#101D35',
        },
        bg: {
          cream: '#F4F7FC',
          soft: '#F4F7FC',
          card: '#FFFFFF',
          'card-warm': '#EAF0FA',
          dark: '#101D35',
        },
        border: {
          silver: '#D9DEE7',
        },
        text: {
          primary: '#101D35',
          body: '#334155',
          muted: '#64748B',
        },
        meeting: {
          bg: '#0D1117',
          panel: '#161B27',
          surface: '#1A2233',
          accent: '#123F78',
        },
      },
      fontFamily: {
        sans: ['var(--font-ibm-arabic)', 'var(--font-jakarta)', 'sans-serif'],
        kufi: ['var(--font-kufi)', 'var(--font-ibm-arabic)', 'sans-serif'],
        display: ['var(--font-kufi)', 'var(--font-jakarta)', 'sans-serif'],
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.25rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        sanad: '0 8px 30px -8px rgba(16, 29, 53, 0.08)',
        'sanad-lg': '0 20px 50px -12px rgba(16, 29, 53, 0.16)',
      },
    },
  },
  plugins: [],
}
export default config
