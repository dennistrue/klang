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
      includeAssets: ["icon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "Klang · Intonationstræning",
        short_name: "Klang",
        lang: "da",
        description: "Find tonen. Mærk din udvikling.",
        theme_color: "#0b1322",
        background_color: "#0b1322",
        display: "standalone",
        start_url: ".",
        scope: ".",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          {
            src: "icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,mp3}"],
        navigateFallback: "index.html",
      },
    }),
  ],
});
