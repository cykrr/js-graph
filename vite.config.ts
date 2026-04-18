import { defineConfig } from 'vite';
import glsl from 'vite-plugin-glsl';

export default defineConfig({
  server: {
    allowedHosts: ["archlinux"]
  },

  plugins: [glsl()],
  build: {
    outDir: 'dist', // Output directory for the build
    rollupOptions: {
      input: {
        main: 'index.html' // Entry point for the build
      }
    }
  }
});
