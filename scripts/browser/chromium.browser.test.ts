import { createServer, type Server } from 'node:http';
import { networkInterfaces } from 'node:os';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launchChromium, launchChromiumOnline } from './chromium.setup';

function readOtherAddress(): string {
  const found = Object.values(networkInterfaces())
    .flatMap((addresses) => addresses ?? [])
    .find(({ internal, family }) => !internal && family === 'IPv4');
  if (found === undefined) throw new Error('this machine has no address outside itself');
  return found.address;
}

describe('the browser of a test', () => {
  const asked: string[] = [];
  let server: Server;
  let browser: Browser;
  let port: number;

  beforeAll(async () => {
    server = createServer(({ headers }, response) => {
      asked.push(String(headers.host));
      response.setHeader('access-control-allow-origin', '*').end('<p>here</p>');
    });
    await new Promise<void>((resolve) => server.listen(0, '0.0.0.0', resolve));
    const address = server.address();
    if (address === null || typeof address === 'string') throw new Error('the server has no port');
    ({ port } = address);
    browser = await launchChromium();
  });

  afterAll(async () => {
    await browser.close();
    server.close();
  });

  it('opens a site of this machine, whose page reaches no other address', async () => {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${String(port)}/`);
    const outside = [
      `http://${readOtherAddress()}:${String(port)}/`,
      'https://talos.invalid/api/agent/export/page',
    ];
    const answers = await page.evaluate(
      async (urls) =>
        await Promise.all(
          urls.map(async (url) => {
            try {
              return (await fetch(url)).status;
            } catch {
              return 'closed';
            }
          }),
        ),
      outside,
    );
    expect(answers).toEqual(['closed', 'closed']);
    expect(asked.every((host) => host.startsWith('localhost'))).toBe(true);
  });

  it('refuses to start online inside a test', async () => {
    await expect(launchChromiumOnline()).rejects.toThrow('a test stays on its machine');
  });
});
