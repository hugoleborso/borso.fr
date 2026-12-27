import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'vite';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    readonly siteAddress: string;
  }
}

const SITE_CONFIG = fileURLToPath(new URL('../vite.config.ts', import.meta.url));

// @FollowsBlueprint test-global-setup
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const outDir = await mkdtemp(path.join(tmpdir(), 'archipel-built-site-'));
  const site = {
    configFile: SITE_CONFIG,
    logLevel: 'error',
    build: { outDir, emptyOutDir: true },
  } as const;
  await build(site);
  const server = await preview({ ...site, preview: { port: 0, proxy: {} } });
  const address = server.resolvedUrls?.local[0];
  if (address === undefined) throw new Error('The site server has no address');
  project.provide('siteAddress', address);
  return async () => {
    await server.close();
    await rm(outDir, { recursive: true, force: true });
  };
}
