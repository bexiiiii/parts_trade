import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#f4f6f8",
        panel: "#ffffff",
        ink: "#1f2937",
        brand: "#f97316",
        accent: "#0b7285",
        mint: "#2f9e44",
        soft: "#e8eef2"
      },
      boxShadow: {
        soft: "0 10px 30px rgba(28, 36, 56, 0.08)"
      }
    }
  },
  plugins: []
};

export default config;
