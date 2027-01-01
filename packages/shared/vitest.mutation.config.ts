import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['[a-z]*/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['./build/waits-counted-in-turns.setup.ts'],
  },
});
