import { globSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '..');
const DEV_ENTRY_POINTS = globSync('apps/*/api/src/main.dev.ts', { cwd: ROOT });
const LISTENING_PORT = /^const DEFAULT_(?:API_|SOCKET_)?PORT = (\d+);$/gmu;
const API_PORT = /^const DEFAULT_(?:API_)?PORT = (\d+);$/mu;
const PROXIED_API_PORT = /^const LOCAL_API_PORT = (\d+);$/mu;

function readApplication(entryPoint: string): string {
  return dirname(dirname(dirname(entryPoint)));
}

describe('local API ports', () => {
  it('gives every port an API or socket listens on to one app only, so two apps run side by side', () => {
    const owners = DEV_ENTRY_POINTS.flatMap((entryPoint) =>
      [...readFileSync(join(ROOT, entryPoint), 'utf8').matchAll(LISTENING_PORT)].map(
        (match) => `${match[1] ?? ''} ${readApplication(entryPoint)}`,
      ),
    );
    const ports = owners.map((owner) => owner.split(' ')[0]);

    expect(owners.filter((_, index) => ports.indexOf(ports[index]) !== index)).toEqual([]);
    expect(DEV_ENTRY_POINTS.length).toBeGreaterThan(1);
  });

  it.each(DEV_ENTRY_POINTS)("proxies the site's /api to the port %s listens on", (entryPoint) => {
    const application = readApplication(entryPoint);
    const listened = API_PORT.exec(readFileSync(join(ROOT, entryPoint), 'utf8'))?.[1];
    const proxied = PROXIED_API_PORT.exec(
      readFileSync(join(ROOT, application, 'vite.config.ts'), 'utf8'),
    )?.[1];

    expect(proxied).toBeDefined();
    expect(proxied).toBe(listened);
  });

  it.each(DEV_ENTRY_POINTS)('names the port %s listens on in every test setup', (entryPoint) => {
    const listened = API_PORT.exec(readFileSync(join(ROOT, entryPoint), 'utf8'))?.[1];
    const named = globSync(`${readApplication(entryPoint)}/test/*.ts`, { cwd: ROOT }).flatMap(
      (setup) => API_PORT.exec(readFileSync(join(ROOT, setup), 'utf8'))?.[1] ?? [],
    );

    expect(named.filter((port) => port !== listened)).toEqual([]);
  });
});
