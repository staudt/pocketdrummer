/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { serviceWorker } from './scripts/sw-plugin';

export default defineConfig(({ mode }) => ({
  base: './',
  // `pnpm dev:lan` serves https on the LAN (self-signed) so the phone gets a secure context for AudioWorklet.
  plugins: [
    // Engine modules also run inside the AudioWorklet (no DOM): keep Preact's dev injection out of them.
    preact({ exclude: [/\/src\/engine\//] }),
    serviceWorker(),
    ...(mode === 'lan' ? [basicSsl()] : []),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
  },
}));
