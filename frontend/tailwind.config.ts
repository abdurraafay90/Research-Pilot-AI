import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        void: "#05080c",
        ink: "#eff8fb",
        muted: "#93a6b5",
        paper: "#09121a",
        panel: "#0d1822",
        panel2: "#111f2b",
        line: "#243443",
        accent: "#34e6c3",
        accent2: "#47b7ff",
        gold: "#f4c76a",
        coral: "#ff6f7d"
      },
      boxShadow: {
        soft: "0 18px 50px rgba(0, 0, 0, 0.34)",
        glow: "0 0 0 1px rgba(52, 230, 195, 0.18), 0 16px 34px rgba(52, 230, 195, 0.14)"
      }
    }
  },
  plugins: []
};

export default config;
