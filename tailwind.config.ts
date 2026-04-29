import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#0E1217", // Very dark blue/black
        foreground: "#FFFFFF",
        card: "#151A23",      // Slightly lighter card background
        border: "#2D3748",    // Subtle dark border
        primary: {
          DEFAULT: "#C0392B", // GTIC Red
          hover: "#962D22",
        },
        dark: {
          DEFAULT: "#151A23",
          lighter: "#1F2937",
        },
        text: {
          DEFAULT: "#A0AEC0", // Secondary gray text
          highlight: "#FFFFFF",
        }
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-conic":
          "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
      },
    },
  },
  plugins: [],
};
export default config;
