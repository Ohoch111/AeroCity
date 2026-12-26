/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Arial', 'Helvetica', 'sans-serif'],
        mono: ['Consolas', '"Courier New"', 'monospace'],
      },
      colors: {
        aero: {
          void: '#f3f0e6',
          panel: '#fffdf7',
          elevated: '#e6e1d4',
          interactive: '#153ee8',
          border: '#111111',
          amber: '#e43b27',
          sky: '#153ee8',
        },
        astana: {
          blue: '#0284c7',
          gold: '#eab308',
          steppe: '#1e293b',
        }
      }
    },
  },
  plugins: [],
}
