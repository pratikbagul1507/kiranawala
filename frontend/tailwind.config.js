export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      colors: {
        brand: { 50: '#fff6f1', 100: '#ffe8dc', 200: '#ffcfb8', 500: '#f05a28', 600: '#d94a1a', 700: '#b03a14' },
        ink: { 900: '#0f172a', 700: '#334155', 500: '#64748b', 300: '#cbd5e1', 100: '#f1f5f9', 50: '#f8fafc' },
      },
      boxShadow: { soft: '0 1px 2px rgba(15,23,42,.04), 0 8px 24px -8px rgba(15,23,42,.10)', lift: '0 2px 4px rgba(15,23,42,.05), 0 16px 32px -12px rgba(15,23,42,.18)' },
    },
  },
  plugins: [],
};
