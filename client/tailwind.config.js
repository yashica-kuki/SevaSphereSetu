/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        forest: "#094C3B",
        ivory: "#F7F8F6",
        sage: "#E4EFE9",
        charcoal: "#1D1E1D",
        border: "#E4E6E3",
        // Warm saffron/marigold gold. Use gold-dark for text on light surfaces.
        gold: {
          DEFAULT: "#F4B942",
          light: "#F8CB73",
          soft: "#FDF1D8",
          dark: "#8A5A00",
        },
        // Warm human accent: hearts, story tags, milestone badges.
        terracotta: {
          DEFAULT: "#D96B43",
          soft: "#FBE6DC",
        },
      },
      fontFamily: {
        sans: ["Inter", "sans-serif"],
        // Warm editorial display face for hero and section headings. Forms, tables and INR figures stay on Inter.
        display: ["Fraunces", "Georgia", "serif"],
      },
      boxShadow: {
        soft: "0 4px 24px rgba(9, 76, 59, 0.07)",
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.25rem",
      },
    },
  },
  plugins: [],
};
