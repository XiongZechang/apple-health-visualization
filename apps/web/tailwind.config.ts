import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#101619",
        canvas: "#f4efe6",
        coral: "#ff7f50",
        sea: "#2d8f85",
        saffron: "#f4b000",
        berry: "#bf4a67"
      },
      boxShadow: {
        panel: "0 18px 60px rgba(22, 35, 43, 0.12)"
      },
      borderRadius: {
        "4xl": "2rem"
      }
    }
  },
  plugins: []
} satisfies Config;

