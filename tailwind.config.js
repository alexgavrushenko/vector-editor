/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  safelist: [
    'bg-emerald-500',
    'bg-blue-500', 
    'bg-violet-500',
    'bg-red-500',
    'bg-gray-500',
    'bg-violet-400',
    'bg-red-400',
    'bg-orange-400',
    'bg-gray-400'
  ],
  plugins: [],
}