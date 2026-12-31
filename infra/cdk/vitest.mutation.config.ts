import { defineTestConfig } from '@borso/shared/build/closed-network';

export default defineTestConfig({
  test: {
    include: ['src/**/*.utils.test.ts'],
    environment: 'node',
    globals: false,
  },
});
