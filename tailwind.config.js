/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: "#0F766E",
        "primary-light": "#14B8A6",
        "primary-dark": "#115E59",
        background: "#F8FAFC",
        text: "#0F172A",
      },
      fontFamily: {
        sans: ["ES Klarheit", "sans-serif"],
        klarheit: ["ES Klarheit"],
        "klarheit-medium": ["ES Klarheit Medium"],
        "klarheit-bold": ["ES Klarheit Bold"],
      },
    },
  },
  plugins: [],
};
