/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        studio: {
          bg: "#071017",
          surface: "#0d1a24",
          card: "#11222f",
          border: "#1e3647",
          accent: "#14b8a6",
          accentHover: "#2dd4bf",
          muted: "#94a3b8",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "Noto Sans Bengali",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
        mono: [
          "JetBrains Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
    },
  },
  plugins: [],
};
