import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// @FollowsBlueprint workspace-test-config
export default defineConfig({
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
    globalSetup: ['./browser/built-site.setup.ts'],
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
