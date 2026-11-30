import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, `${import.meta.dirname}/..`, '');
  const express = `http://localhost:${env.PORT ?? '3000'}`;

  return {
    plugins: [react()],
    server: {
      port: Number(env.VITE_PORT ?? '5173'),
      strictPort: true,
      proxy: {
        '/api': express,
        '/health': express,
        '/ws': { target: express, ws: true },
      },
    },
  };
});
