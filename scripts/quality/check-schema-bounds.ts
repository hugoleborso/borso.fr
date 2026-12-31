#!/usr/bin/env tsx

import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { z } from 'zod';
import { listSourceFiles } from '../source-files.adapter';

const REPOSITORY_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const APPS_DIRECTORY = join(REPOSITORY_ROOT, 'apps');
const CORE = fileURLToPath(new URL('./schema-bounds.core.ts', import.meta.url));
const loadBundle = createRequire(import.meta.url);
const bundleSchema = z.object({ unordered: z.array(z.string()) });

async function listUnorderedInApp(app: string, directory: string): Promise<readonly string[]> {
  const appRoot = join(APPS_DIRECTORY, app);
  const files = listSourceFiles(join(appRoot, 'api/src'), '**/*.schema.ts');
  if (files.length === 0) return [];
  const outfile = join(directory, `${app}.cjs`);
  const lines = files.flatMap((file, index) => [
    `import * as slice${String(index)} from ${JSON.stringify(file)};`,
    `unordered.push(...listUnorderedExports(${JSON.stringify(relative(REPOSITORY_ROOT, file))}, slice${String(index)}));`,
  ]);
  await build({
    stdin: {
      contents: [
        `import { listUnorderedExports } from ${JSON.stringify(CORE)};`,
        'export const unordered = [];',
        ...lines,
      ].join('\n'),
      resolveDir: appRoot,
    },
    tsconfig: join(appRoot, 'tsconfig.json'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    logLevel: 'error',
    outfile,
  });
  return bundleSchema.parse(loadBundle(outfile)).unordered;
}

const directory = mkdtempSync(join(tmpdir(), 'schema-bounds-'));
try {
  const apps = readdirSync(APPS_DIRECTORY);
  const unordered = (
    await Promise.all(apps.map((app) => listUnorderedInApp(app, directory)))
  ).flat();
  for (const line of unordered) process.stderr.write(`[check-schema-bounds] ${line}\n`);
  if (unordered.length > 0) process.exitCode = 1;
  else console.log('[check-schema-bounds] every request that carries two bounds orders them');
} finally {
  rmSync(directory, { recursive: true });
}
