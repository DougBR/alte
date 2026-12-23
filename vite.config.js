import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relative, so one build works under /alte/ on GitHub Pages and at the root of the native apps.
  base: "./",
  plugins: [
    react(),
    VitePWA({
      // Same address as the old hand-written worker, so installed copies update to this one.
      filename: "sw.js",
      registerType: "autoUpdate",
      injectRegister: false,
      manifest: false,
      workbox: { globPatterns: ["**/*.{html,js,css,woff2,png,svg,ico,json}"], globIgnores: ["**/*cyrillic*", "**/*vietnamese*"] },
    }),
  ],
  test: { include: ["{shared,server,src}/**/*.test.js"] },
});
