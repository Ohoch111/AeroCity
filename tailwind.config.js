/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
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
