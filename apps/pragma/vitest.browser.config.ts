import { fileURLToPath } from 'node:url';
import { buildAnswerShapes } from '@borso/shared/build/answer-shapes';
import { defineConfig } from 'vitest/config';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// @FollowsBlueprint workspace-test-config
export default defineConfig({
  define: {
    __BUILD_VERSION__: JSON.stringify('test'),
    __ANSWER_SHAPES__: JSON.stringify(buildAnswerShapes(fromHere('./'), 'AppRouter')),
  },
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
