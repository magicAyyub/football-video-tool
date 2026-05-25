import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Configuration Vite optimisée pour Tauri
export default defineConfig({
  plugins: [react()],
  // Empêcher Vite d'obscurcir les erreurs Rust
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: false,
    hmr: {
      protocol: "ws",
      host: "localhost",
      port: 1421,
    },
    watch: {
      // Ignorer les fichiers Rust pour éviter les rechargements inutiles
      ignored: ["**/src-tauri/**"],
    },
  },
});
