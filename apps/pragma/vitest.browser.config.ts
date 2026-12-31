import { fileURLToPath } from 'node:url';
import { defineTestConfig } from '@borso/shared/build/closed-network';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// @FollowsBlueprint workspace-test-config
export default defineTestConfig({
  define: { __BUILD_VERSION__: JSON.stringify('test') },
  resolve: {
    alias: {
      '@site': fromHere('./site/src'),
      '@api': fromHere('./api/src'),
      '@domain': fromHere('./domain'),
    },
  },
  test: {
    environment: 'node',
    include: ['browser/**/*.browser.test.ts'],
    testTimeout: 60_000,
    fileParallelism: false,
    hookTimeout: 60_000,
  },
});
