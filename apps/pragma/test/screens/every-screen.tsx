import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import '@fontsource-variable/geist/index.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRoot } from 'react-dom/client';
import { afterAll, beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';
import { locators, page } from 'vitest/browser';
import '@site/i18n/i18n.setup';
import '@site/styles/tokens.css';
import '@borso/shared/interface/marked-scrolling.css';
import { App } from '@site/App';
import { AppErrorBoundary } from '@site/components/organisms/AppErrorBoundary';
import { readTransport } from '@site/lib/api.client';
import { createQueryClient, startScreenBehaviour } from '@site/lib/screen-runtime.setup';
import { meKeys } from '@site/lib/queries/me.queries';
import { forgetSessionMarker, rememberSessionMarker } from '@site/lib/session-marker.adapter';
import type { ScreenSize } from '../../../../packages/shared/interface/screen-sizes.core';
import { measureScrolling } from '../../../../packages/shared/interface/scroll-measure.core';
import { listScrollFaults } from '../../../../packages/shared/interface/scroll-verdict.core';
import { planVisits, type Visit } from '../../../../scripts/quality/screen-walk.core';
import { screenWalk } from '../screen-walk';
import { SCREEN_IDS } from './band.fixture';
import { SIGNED_IN_MEMBER } from './reads.fixture';
import { answerFromFixtures, type NetworkMood, type TypedNetwork } from './typed-network';

declare module 'vitest/browser' {
  interface LocatorSelectors {
    bySelector: (selector: string) => ReturnType<typeof page.getByText>;
  }
}
locators.extend({ bySelector: (selector: string) => selector });

const FRAME_MS = 10;
const QUIET_MS = 60;
const QUIET_LIMIT_MS = 3000;
const PENDING_LOOK_MS = 120;
const OPEN_SHEET = '[role=dialog], [role=alertdialog], dialog[open]';
const BROKEN_TEXT = /\bundefined\b|\bNaN\b|Invalid Date|\[object Object\]/u;
const MOODS_REACHED_BY_NAVIGATION: ReadonlySet<NetworkMood> = new Set(['pending', 'failed']);
const VISITS = planVisits(screenWalk, new Map(Object.entries(SCREEN_IDS)));

const pause = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

interface MountedScreen {
  readonly client: QueryClient;
  readonly network: TypedNetwork;
}

function mountAt(visit: Visit, mood: NetworkMood): MountedScreen {
  if (visit.isSignedOut) forgetSessionMarker();
  else rememberSessionMarker();
  readTransport.reset();
  history.pushState(null, '', visit.path);
  const network = answerFromFixtures(mood, screenWalk.longTexts);
  const client = createQueryClient();
  if (MOODS_REACHED_BY_NAVIGATION.has(mood))
    client.setQueryData(meKeys.profile(), SIGNED_IN_MEMBER);
  const host = document.createElement('div');
  host.id = 'root';
  document.body.replaceChildren(host);
  const root = createRoot(host);
  root.render(
    <AppErrorBoundary>
      <QueryClientProvider client={client}>
        <App />
      </QueryClientProvider>
    </AppErrorBoundary>,
  );
  onTestFinished(() => {
    root.unmount();
    client.clear();
    network.restore();
  });
  return { client, network };
}

async function settle({ client, network }: MountedScreen): Promise<void> {
  const deadline = performance.now() + QUIET_LIMIT_MS;
  let changedAt = performance.now();
  const observer = new MutationObserver(() => {
    changedAt = performance.now();
  });
  observer.observe(document.body, { subtree: true, childList: true, attributes: true });
  const isBusy = (): boolean =>
    network.countPending() > 0 ||
    client.isFetching() > 0 ||
    performance.now() - changedAt < QUIET_MS;
  while (isBusy() && performance.now() < deadline) await pause(FRAME_MS);
  observer.disconnect();
  await document.fonts.ready;
}

function isShown(selector: string): boolean {
  return [...document.querySelectorAll(selector)].some((element) => element.checkVisibility());
}

async function waitUntilShown(selector: string): Promise<void> {
  const deadline = performance.now() + QUIET_LIMIT_MS;
  while (!isShown(selector) && performance.now() < deadline) await pause(FRAME_MS);
}

async function listVisitFaults(visit: Visit, mood: NetworkMood): Promise<readonly string[]> {
  const mounted = mountAt(visit, mood);
  if (mood === 'pending') await pause(PENDING_LOOK_MS);
  else await settle(mounted);
  const faults: string[] = [];
  const expected = visit.path.split('?')[0];
  if (location.pathname !== expected) faults.push(`opened ${location.pathname}`);
  for (const step of visit.steps) {
    if (typeof step !== 'string') throw new TypeError('a component screen only clicks');
    await page.bySelector(step).first().click({ timeout: 2000 });
  }
  if (visit.isSheet) await waitUntilShown(OPEN_SHEET);
  if (visit.steps.length > 0) await settle(mounted);
  const text = document.body.innerText;
  if (text.trim() === '') faults.push('draws nothing');
  const broken = BROKEN_TEXT.exec(text);
  if (broken !== null) faults.push(`writes ${broken[0]}`);
  const hasAlert = isShown('main [role=alert], #root > [role=alert]');
  if (mounted.network.failed.length > 0 && !isShown('[role=alert]')) faults.push(SILENT_FAILURE);
  if (mood !== 'failed' && hasAlert) faults.push('shows an alert');
  if (visit.isSheet && !isShown(OPEN_SHEET)) faults.push('shows no sheet');
  faults.push(...mounted.network.unanswered.map((read) => `asks for ${read}`));
  return [...faults, ...listScrollFaults(measureScrolling(window), true)];
}

const SILENT_FAILURE = 'says nothing of the failed read';
const SCREENS_SILENT_ON_FAILURE = new Set([
  '/app',
  '/setlists/:setlistId/audience',
  '/setlists/:setlistId/vote (before the vote)',
  '/compos',
  '/inspirations',
  '/account (sign-in)',
  '/account (notifications)',
  '/vote/:sessionId',
]);
const KNOWN_FAULTS: Readonly<Record<string, string>> = {
  '375 long /sessions/:sessionId (setlist)':
    'the page scrolls down: 780 px in 667 px, 0 px of it one marked list',
  '375 long /compos/:compositionId/sketch':
    'the page scrolls down: 812 px in 667 px, 0 px of it one marked list',
};

function listKnownFaults(size: ScreenSize, mood: NetworkMood, { name }: Visit): readonly string[] {
  if (mood === 'failed' && SCREENS_SILENT_ON_FAILURE.has(name)) return [SILENT_FAILURE];
  const known = KNOWN_FAULTS[`${String(size.width)} ${mood} ${name}`];
  return known === undefined ? [] : [known];
}

const DATA_MOODS: ReadonlySet<NetworkMood> = new Set(['seeded', 'long']);

function planMood(mood: NetworkMood): readonly Visit[] {
  if (DATA_MOODS.has(mood)) return VISITS;
  return VISITS.filter(({ steps }) => steps.length === 0);
}

export function describeEveryScreen(size: ScreenSize, moods: readonly NetworkMood[]): void {
  beforeAll(async () => {
    await page.viewport(size.width, size.height);
    startScreenBehaviour();
  });
  afterAll(() => {
    vi.useRealTimers();
  });
  describe.each(moods)(`every screen at ${String(size.width)}, %s`, (mood) => {
    it.each(planMood(mood).map((visit) => [visit.name, visit] as const))('%s', async (_, visit) => {
      expect(await listVisitFaults(visit, mood)).toEqual(listKnownFaults(size, mood, visit));
    });
  });
}
