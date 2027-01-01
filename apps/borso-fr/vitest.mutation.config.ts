import { defineConfig } from 'vitest/config';

// @FollowsBlueprint workspace-test-config
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'pure',
          environment: 'jsdom',
          setupFiles: ['@borso/shared/build/waits-counted-in-turns', './site/src/test-setup.ts'],
          include: ['site/src/**/*.{core,utils,adapter,hook}.test.{ts,tsx}'],
        },
      },
    ],
  },
});
