import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  test: {
    projects: [
      {
        server: { fs: { strict: false } },
        resolve: {
          alias: {
            '@site': fromHere('./site/src'),
            '@api': fromHere('./api/src'),
            '@domain': fromHere('./domain'),
          },
        },
        test: {
          name: 'pure',
          environment: 'node',
          setupFiles: [
            '@borso/shared/build/jsdom-missing-apis',
            '@borso/shared/build/waits-counted-in-turns',
          ],
          include: [
            'domain/**/*.core.test.ts',
            'api/src/**/*.{core,utils,adapter}.test.ts',
            'site/src/**/*.{core,utils,adapter,hook}.test.{ts,tsx}',
            'scripts/**/*.core.test.ts',
            'scripts/**/*.adapter.test.ts',
          ],
        },
      },
    ],
  },
});
