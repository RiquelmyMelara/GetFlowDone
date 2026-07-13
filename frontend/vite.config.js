import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The API routes live at the server root (/auth, /products, ...), so in dev we
// proxy each prefix to Nest rather than prefixing every call with a host. That
// keeps VITE_API_URL empty locally and sidesteps CORS.
const API_PREFIXES = ["/auth", "/integrations", "/products", "/onboarding", "/agent", "/webhook"];

export default defineConfig({
  plugins: [react()],
  build: { outDir: "build" },
  server: {
    port: 3000,
    proxy: Object.fromEntries(
      API_PREFIXES.map((prefix) => [
        prefix,
        { target: "http://localhost:3001", changeOrigin: true },
      ]),
    ),
  },
});
