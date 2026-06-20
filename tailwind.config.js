/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './components/**/*.{js,vue,ts}',
    './layouts/**/*.vue',
    './pages/**/*.vue',
    './plugins/**/*.{js,ts}',
    './app.vue',
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: '#0D1117',
          secondary: '#161B22',
          tertiary: '#21262D',
        },
        border: '#30363D',
        text: {
          DEFAULT: '#E6EDF3',
          secondary: '#8B949E',
        },
        accent: {
          DEFAULT: '#238636',
          hover: '#2EA043',
        },
        major: '#F85149',
        minor: '#D29922',
        patch: '#238636',
        prerelease: '#8B949E',
      },
      fontFamily: {
        sans: ['DM Sans', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
}
