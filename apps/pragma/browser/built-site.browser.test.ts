import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SITE_CONFIG = fileURLToPath(new URL('../vite.config.ts', import.meta.url));
const NEEDED_WITH_NO_NETWORK = ['/node_modules/@tanstack/', '/lib/stage-scene.adapter.ts'];

// @FollowsBlueprint test-pure-unit
describe('the built site', () => {
  const built = { folder: '', html: '', files: new Map<string, readonly string[]>() };

  beforeAll(async () => {
    built.folder = await mkdtemp(path.join(tmpdir(), 'pragma-built-site-'));
    const outputs = await build({
      configFile: SITE_CONFIG,
      logLevel: 'error',
      build: { outDir: built.folder, emptyOutDir: true },
    });
    for (const output of Array.isArray(outputs) ? outputs : [outputs]) {
      if (!('output' in output)) throw new Error('the build watches instead of ending');
      for (const file of output.output)
        if (file.type === 'chunk') built.files.set(file.fileName, file.moduleIds);
    }
    built.html = await readFile(path.join(built.folder, 'index.html'), 'utf8');
  }, 120_000);

  afterAll(async () => {
    await rm(built.folder, { recursive: true, force: true });
  });

  it.each(NEEDED_WITH_NO_NETWORK)(
    'names in index.html every file that holds %s, since the service worker keeps only those',
    (module) => {
      const files = [...built.files]
        .filter(([, moduleIds]) => moduleIds.some((moduleId) => moduleId.includes(module)))
        .map(([fileName]) => fileName);
      expect(files).toHaveLength(1);
      expect(files.filter((file) => !built.html.includes(`"/${file}"`))).toEqual([]);
    },
  );
});
