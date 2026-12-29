import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { type BatchedAnswer, READ_BATCH_PATH, type ReadBatch } from '@domain/read-batch.core';
import { FakeBandServer } from '@site/lib/band/fake-band-server.test-utils';
// eslint-disable-next-line no-restricted-imports -- these tests read stored records and measure no text, on a profile kept across restarts
import { type BrowserContext, chromium, type Page, webkit } from 'playwright';
import { build } from 'vite';
import type { BandPage } from './band-page.setup';

declare global {
  var bandPage: BandPage;
}

const fromHere = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

const ENGINES = { chromium, webkit } as const;
const PAGE_SCRIPT = 'band-page.js';
const PAGE = `<!doctype html><title>band</title><script type="module" src="/${PAGE_SCRIPT}"></script>`;
const TYPE_BY_EXTENSION: Readonly<Record<string, string>> = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
};

export function readEngine() {
  const name = process.env.PRAGMA_BROWSER_ENGINE ?? 'chromium';
  if (name !== 'chromium' && name !== 'webkit') throw new Error(`no engine is named ${name}`);
  return ENGINES[name];
}

async function buildPage(outDir: string): Promise<void> {
  await build({
    configFile: false,
    root: fromHere('.'),
    logLevel: 'error',
    define: { __BUILD_VERSION__: JSON.stringify('test') },
    resolve: {
      alias: {
        '@site': fromHere('../site/src'),
        '@api': fromHere('../api/src'),
        '@domain': fromHere('../domain'),
      },
    },
    build: {
      outDir,
      emptyOutDir: true,
      minify: false,
      rollupOptions: {
        input: fromHere('./band-page.setup.ts'),
        output: { entryFileNames: PAGE_SCRIPT },
      },
    },
  });
}

async function readText(incoming: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of incoming) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

async function toBatchedAnswer(response: Response): Promise<BatchedAnswer> {
  const etag = response.headers.get('etag');
  return {
    status: response.status,
    contentType: response.headers.get('content-type'),
    ...(etag === null ? {} : { etag }),
    body: await response.text(),
  };
}

export interface BandSite {
  readonly server: FakeBandServer;
  readonly openBrowser: () => Promise<BrowserContext>;
  readonly openTab: (browser: BrowserContext) => Promise<Page>;
  readonly close: () => Promise<void>;
}

// @FollowsBlueprint test-fixtures-object-mother
export async function startBandSite(): Promise<BandSite> {
  const folder = await mkdtemp(path.join(tmpdir(), 'pragma-band-'));
  const files = path.join(folder, 'site');
  const profile = path.join(folder, 'profile');
  await buildPage(files);
  const server = new FakeBandServer();

  async function answerApi(incoming: IncomingMessage, address: URL): Promise<Response> {
    const { method = 'GET' } = incoming;
    const body = await readText(incoming);
    if (address.pathname === READ_BATCH_PATH) {
      const { reads }: ReadBatch = JSON.parse(body);
      const answers = reads.map(async (read) => {
        const request = new Request(new URL(read.path, address), { headers: { ...read.headers } });
        return await toBatchedAnswer(await server.answer(request));
      });
      return Response.json({ answers: await Promise.all(answers) });
    }
    const headers = Object.entries(incoming.headers).map(([name, value]) => [name, String(value)]);
    const init = { method, headers: Object.fromEntries(headers) };
    return await server.answer(new Request(address, body === '' ? init : { ...init, body }));
  }

  async function answer(incoming: IncomingMessage, outgoing: ServerResponse): Promise<void> {
    const address = new URL(incoming.url ?? '/', `http://${incoming.headers.host}`);
    if (address.pathname.startsWith('/api/')) {
      const response = await answerApi(incoming, address);
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(await response.text());
      return;
    }
    if (address.pathname === '/') {
      outgoing.writeHead(200, { 'content-type': 'text/html' }).end(PAGE);
      return;
    }
    const type = TYPE_BY_EXTENSION[path.extname(address.pathname)] ?? 'application/octet-stream';
    const file = await readFile(path.join(files, path.normalize(address.pathname)));
    outgoing.writeHead(200, { 'content-type': type }).end(file);
  }

  const listener = createServer((incoming, outgoing) => {
    answer(incoming, outgoing).catch(() => incoming.socket.destroy());
  });
  await new Promise<void>((resolve) => {
    listener.listen(0, 'localhost', resolve);
  });
  const address = listener.address();
  if (address === null || typeof address === 'string') throw new Error('the site has no port');
  const url = `http://localhost:${address.port}/`;

  return {
    server,
    openBrowser: async () => await readEngine().launchPersistentContext(profile),
    openTab: async (browser) => {
      const tab = await browser.newPage();
      await tab.goto(url);
      await tab.waitForFunction(() => 'bandPage' in globalThis);
      await tab.evaluate(async () => {
        await bandPage.open();
      });
      return tab;
    },
    close: async () => {
      listener.closeAllConnections();
      listener.close();
      await rm(folder, { recursive: true, force: true });
    },
  };
}
