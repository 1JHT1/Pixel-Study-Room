import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 前端开发服务器:4173（避开 Windows 可能保留的 5099–5198 端口段）, /api 代理到后端 3001
export default defineConfig({
  plugins: [react()],
  server: {
    port: 4173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
