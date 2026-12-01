import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const ROOT_ENV = `${import.meta.dirname}/../.env`;

function rootEnv(): Record<string, string | undefined> {
  const file = existsSync(ROOT_ENV) ? parseEnv(readFileSync(ROOT_ENV, 'utf8')) : {};
  return { ...file, ...process.env };
}

export default defineConfig(() => {
  const env = rootEnv();
  const express = `http://localhost:${env.PORT ?? '3000'}`;

  return {
    plugins: [react(), tailwindcss()],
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
