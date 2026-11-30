import { defineConfig } from 'vitest/config';

// @FollowsBlueprint workspace-test-config
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'pure',
          environment: 'jsdom',
          include: [
            'site/src/**/*.core.test.ts',
            'site/src/**/*.utils.test.ts',
            'site/src/**/*.adapter.test.ts',
          ],
        },
      },
    ],
  },
});
