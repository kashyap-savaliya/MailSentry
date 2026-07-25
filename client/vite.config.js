import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Vite dev-server config.
 *
 * The `/api` proxy forwards frontend API calls to the Express backend on port
 * 4300, so the app works from a single origin during development (no CORS
 * headaches, no hard-coded backend URL in the client).
 */
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:4300",
        changeOrigin: true,
      },
    },
  },
});
