import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [svelte()],
  // Sin rutas absolutas: dist/ tiene que poder servirse desde cualquier origen.
  base: './',
  build: { outDir: 'dist', emptyOutDir: true },
  server: {
    port: 5173,
    // Solo en desarrollo: deja leer ejemplos/ para poder cargar los fixtures
    // desde la app al hacer las comprobaciones manuales. No afecta a dist/.
    fs: { allow: ['..'] }
  }
});
