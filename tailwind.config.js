/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        'page-bg': '#EDE8E0',
        'card-bg': '#F5F2ED',
        'card-bg-alt': '#FFFFFF',
        'text-primary': '#2C3E50',
        'text-secondary': '#5D6D7E',
        'accent-green': '#2E7D32',
        'accent-light-green': '#66BB6A',
        'accent-orange': '#E8712B',
        'accent-red': '#E74C3C',
        'accent-gold': '#F0A830',
        'border-warm': '#DCD7D0',
        'charcoal': '#1A2530',
      },
      fontFamily: {
        'sans': ['Inter', 'Arial', 'sans-serif'],
        'mono': ['JetBrains Mono', 'Courier New', 'monospace'],
      },
      fontSize: {
        'display': ['52px', { lineHeight: '1.1', letterSpacing: '-0.02em', fontWeight: '800' }],
        'headline': ['32px', { lineHeight: '1.2', fontWeight: '700' }],
        'label-caps': ['12px', { lineHeight: '1.2', letterSpacing: '0.05em', fontWeight: '600' }],
        'data': ['13px', { lineHeight: '1.4', fontWeight: '400' }],
        'attribution': ['11px', { lineHeight: '1.2', fontWeight: '400' }],
      },
    },
  },
  plugins: [],
}
