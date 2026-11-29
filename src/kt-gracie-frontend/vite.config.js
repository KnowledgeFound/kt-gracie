import { fileURLToPath, URL } from 'url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import environment from 'vite-plugin-environment';
import dotenv from 'dotenv';
import { ViteImageOptimizer } from 'vite-plugin-image-optimizer';

dotenv.config({ path: '../../.env' });

export default defineConfig({
  build: {
    emptyOutDir: true,
  },
  optimizeDeps: {
    esbuildOptions: {
      define: {
        global: "globalThis",
      },
    },
  },
  server: {
    // wllama's multi-threaded WASM build needs SharedArrayBuffer, which the
    // browser only exposes on a cross-origin-isolated page. It matters most on
    // devices with no WebGPU, where multi-thread is roughly 3x single-thread.
    // Safe now that the webfonts are served from this origin — a cross-origin
    // stylesheet would be blocked by COEP.
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      // credentialless, not require-corp: lesson videos are streamed from
      // media.knowledgefound.org, which sends no CORS/CORP headers. See the
      // matching note in public/.ic-assets.json5.
      "Cross-Origin-Embedder-Policy": "credentialless",
    },
    proxy: {
      "/api": {
        target: "http://127.0.0.1:4943",
        changeOrigin: true,
      },
    },
  },
  plugins: [
    react(),
    environment("all", { prefix: "CANISTER_" }),
    environment("all", { prefix: "DFX_" }),
    ViteImageOptimizer({
      includePublic: true,
      logStats: true,      
      png: { quality: 80 },
      jpeg: { quality: 75 },
      jpg: { quality: 75 },
      webp: { quality: 80 },
      avif: { quality: 70 },
      cache: true,
      cacheLocation: 'node_modules/.cache/vite-plugin-image-optimizer',
    })
  ],
  resolve: {
    alias: [
      {
        find: "declarations",
        replacement: fileURLToPath(
          new URL("../declarations", import.meta.url)
        ),
      },
      {
        find: "@",
        replacement: fileURLToPath(
          new URL("./src", import.meta.url)
        ),
      },
    ],
    dedupe: ['@icp-sdk/core'],
  },
});
