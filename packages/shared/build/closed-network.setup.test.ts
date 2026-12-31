// @vitest-environment node
import { createServer } from 'node:http';
import { get } from 'node:https';
import { describe, expect, it } from 'vitest';
import { defineTestConfig } from './closed-network.config';

const askWithTheNodeModule = async (url: string) =>
  await new Promise((resolve, reject) => {
    get(url, resolve).on('error', reject);
  });

describe('the network of a test process', () => {
  it('refuses fetch to another machine and names it', async () => {
    await expect(fetch('https://talos.invalid/api')).rejects.toMatchObject({
      cause: { message: 'a test reached for talos.invalid, and a test stays on its machine' },
    });
  });

  it('refuses the vendor SDKs, which go through node:https', async () => {
    await expect(askWithTheNodeModule('https://s3.invalid')).rejects.toThrow(
      'a test reached for s3.invalid',
    );
  });

  it('lets a test reach a server on its own machine', async () => {
    const server = createServer((_request, response) => response.end('here'));
    await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
    const address = server.address();
    const port = typeof address === 'object' ? address?.port : undefined;
    const answer = await fetch(`http://localhost:${String(port)}`);
    expect(await answer.text()).toBe('here');
    server.close();
  });
});

describe('defineTestConfig', () => {
  it('keeps the environment a configuration sets, and closes the network beside it', () => {
    const { test } = defineTestConfig({ test: { env: { TZ: 'UTC' }, globals: true } });
    expect(test).toMatchObject({ globals: true, env: { TZ: 'UTC' } });
    expect(test?.env?.NODE_OPTIONS).toMatch(/--import=file:.*closed-network\.setup\.js$/u);
  });
});
