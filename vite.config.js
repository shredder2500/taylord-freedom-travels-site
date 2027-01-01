import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { servicePath, serviceRoutes } from './src/service-routes.js';
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    sourcemap: false,
    rollupOptions: {
      input: {
        home: resolve('index.html'),
        ...Object.fromEntries(Object.keys(serviceRoutes).map(id => [id, resolve(servicePath(id), 'index.html')]))
      }
    }
  },
});
