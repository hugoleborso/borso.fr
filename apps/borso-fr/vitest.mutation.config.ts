import { defineTestConfig } from '@borso/shared/build/closed-network';

// @FollowsBlueprint workspace-test-config
export default defineTestConfig({
  test: {
    projects: [
      {
        test: {
          name: 'pure',
          environment: 'jsdom',
          setupFiles: ['./site/src/test-setup.ts'],
          include: ['site/src/**/*.{core,utils,adapter,hook}.test.{ts,tsx}'],
        },
      },
    ],
  },
});
