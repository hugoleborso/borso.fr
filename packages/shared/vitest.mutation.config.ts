import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'account-handling/**/*.test.ts',
      'persistence/**/*.test.ts',
      'http/**/*.test.ts',
      'notifications/**/*.test.ts',
      'observability/**/*.test.ts',
      'interface/**/*.test.ts',
      'random/**/*.test.ts',
    ],
    environment: 'jsdom',
    globals: false,
  },
});
