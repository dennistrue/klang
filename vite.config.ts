import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  base: process.env.BASE_PATH || "/",
  server: { allowedHosts: [".chatgpt.site"] },
  preview: { allowedHosts: [".chatgpt.site"] },
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      includeAssets: [
        "pitch-story-icon.svg",
        "pitch-story-apple-touch-icon.png",
      ],
      manifest: {
        name: "Pitch Story · Find your voice",
        short_name: "Pitch Story",
        lang: "en",
        description: "Your voice. Your story.",
        theme_color: "#fff8ee",
        background_color: "#fff8ee",
        display: "standalone",
        start_url: ".",
        scope: ".",
        icons: [
          {
            src: "pitch-story-icon-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "pitch-story-icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
      workbox: {
        // A dropped import can leave a worker "installed" without fetch or
        // SKIP_WAITING handlers. Keep the whole updater in one download.
        inlineWorkboxRuntime: true,
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,mp3,webp}"],
        navigateFallback: "index.html",
      },
    }),
  ],
});
