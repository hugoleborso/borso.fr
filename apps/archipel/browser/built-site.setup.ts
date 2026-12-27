import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'vite';
import type { TestProject } from 'vitest/node';

const SITE_CONFIG = fileURLToPath(new URL('../vite.config.ts', import.meta.url));

declare module 'vitest' {
  interface ProvidedContext {
    siteAddress: string;
  }
}

/**
 * @Blueprint test-built-site-global-setup
 * @BlueprintName Built Site Global Setup
 * @BlueprintUsage Use for the vitest `globalSetup` of a browser suite, so its files share one site instead of starting a server each.
 * @BlueprintDescription Builds the site once into a folder of its own and serves that build on a free port, then provides the address to every test file, which reads it with `inject`. The `test:browser` script sets `NODE_ENV=production`, because Vitest sets `test` and Vite then bundles the development React, which is slower and does not ship. The pages under test are the ones that ship, and no worker waits for a dev server to transform the modules again. The folder is a temporary one, so two runs side by side never read each other's build, and the returned teardown stops the server before it deletes the folder.
 */
export default async function serveBuiltSite({
  provide,
}: TestProject): Promise<() => Promise<void>> {
  const outDir = await mkdtemp(join(tmpdir(), 'archipel-site-'));
  const site = { configFile: SITE_CONFIG, logLevel: 'error', build: { outDir } } as const;
  await build(site);
  const server = await preview({ ...site, preview: { port: 0, proxy: {} } });
  const address = server.resolvedUrls?.local[0];
  if (address === undefined) throw new Error('The built site has no address');
  provide('siteAddress', address);
  return async () => {
    await server.close();
    await rm(outDir, { recursive: true });
  };
}
