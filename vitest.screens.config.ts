import { defineTestConfig } from './packages/shared/build/closed-network.config';

export default defineTestConfig({
  test: {
    include: ['scripts/{browser,screens}/**/*.browser.test.ts'],
    environment: 'node',
    hookTimeout: 60_000,
    testTimeout: 60_000,
  },
});
