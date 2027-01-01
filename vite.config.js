import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      workbox: { maximumFileSizeToCacheInBytes: 5 * 1024 * 1024 },
      registerType: "autoUpdate",
      includeAssets: ["icon-192.png", "icon-512.png", "favicon.svg", "favicon-32.png", "favicon.ico", "apple-touch-icon.png", "icon-maskable-512.png", "maskot/*.webp", "maskot/cut/*.webp", "maskot/prace/*.webp", "avatar/*.webp", "landing/*.webp", "clanky/*.webp"],
      manifest: {
        name: "Spay",
        short_name: "Spay",
        description: "Evidence směn, mzdy a dýšek",
        theme_color: "#0A6FE6",
        background_color: "#F4F8FF",
        display: "standalone",
        start_url: "/",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ],
});
