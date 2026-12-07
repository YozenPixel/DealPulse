import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { contentSecurityPolicy } from "./csp-plugin";

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    contentSecurityPolicy(
      loadEnv(mode, __dirname).VITE_API_URL ?? "http://localhost:4000",
    ),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 3000,
    open: false,
  },
}));
