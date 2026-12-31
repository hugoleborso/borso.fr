import { defineTestConfig } from './build/closed-network.config';

export default defineTestConfig({
  test: {
    include: ['[a-z]*/**/*.test.ts'],
    environment: 'jsdom',
  },
});
