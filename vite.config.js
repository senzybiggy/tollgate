import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:4021',
      '/t': 'http://localhost:4021',
      '/tolls': 'http://localhost:4021',
    },
  },
});
