import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Builds into ../static/dist so Flask can serve it. In dev, API calls are
// proxied to the Flask server on :5000.
export default defineConfig({
  plugins: [react()],
  base: "/static/dist/",
  build: {
    outDir: "../static/dist",
    emptyOutDir: true,
    target: "es2020",
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks: (id) => (id.includes("node_modules") ? "vendor" : undefined),
      },
    },
  },
  server: {
    proxy: { "/api": "http://127.0.0.1:5000" },
  },
});
