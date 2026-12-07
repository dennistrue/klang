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
      includeAssets: ["sonra-icon.svg", "sonra-apple-touch-icon.png"],
      manifest: {
        name: "Sonra · Intonationstræning",
        short_name: "Sonra",
        lang: "da",
        description: "Find tonen. Mærk din udvikling.",
        theme_color: "#181c2a",
        background_color: "#181c2a",
        display: "standalone",
        start_url: ".",
        scope: ".",
        icons: [
          { src: "sonra-icon-192.png", sizes: "192x192", type: "image/png" },
          {
            src: "sonra-icon-512.png",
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
