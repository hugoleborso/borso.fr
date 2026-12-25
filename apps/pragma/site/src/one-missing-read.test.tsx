// @vitest-environment jsdom
import { type BandCollectionName, READ_GROUPS } from '@domain/read-group.core';
import { hashKey } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { i18next } from './i18n/i18n.setup';
import { App } from './App';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from './lib/queries/queries.test-utils';
import { rememberSessionMarker } from './lib/session-marker.adapter';
import { BandProvider } from './lib/band/band-provider.test-utils';
import { whenBandStarted } from './lib/band/band-start.test-utils';
import { bandListKey } from './lib/band/band-lists.core';
import { isShownOnScreen } from './lib/failure-notice.core';
import { ADA, listAddresses, readBody } from './one-missing-read.test-utils';

const FIRST_VIEW = 'the page as it opens';
const SETTLE_TURNS = 60;
const ALWAYS_TRUE: ReadonlySet<string> = new Set([
  'The latest data could not be loaded. Check the connection.',
  'Close this message',
  'Try again',
  'Refresh',
  'Catalog',
  'Filter: Open',
  'Open',
  'Open the session',
  'Open ›',
  'Transition comment',
  'This device cannot draw the stage in 3D. The list works.',
]);
const ABSENCES: ReadonlySet<string> = new Set(
  (
    [
      'bars.ownerNone',
      'gear.stage.nobody',
      'lineup.noLineup',
      'practice.notOffered',
      'scene.noChordpro',
      'scene.unknownSong',
      'sessions.practiceSongs.empty',
      'setlist.noteTransition',
      'takes.unknownSession',
    ] as const
  ).map((key) => i18next.t(key)),
);

const QUALIFIED_STATEMENTS = [
  {
    statement: i18next.t('freeSlots.book'),
    warning: i18next.t('freeSlots.excluded.noCalendar', { name: 'Bo' }),
  },
];

type ShownTexts = readonly string[];
type ShownByView = ReadonlyMap<string, ShownTexts>;

const ADDRESSES = listAddresses();

class SilentObserver {
  observe(): void {
    return undefined;
  }
  unobserve(): void {
    return undefined;
  }
  disconnect(): void {
    return undefined;
  }
}

// @FollowsBlueprint test-jsdom-gap-stub
function stubBrowserMissingFromJsdom(): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  vi.stubGlobal('IntersectionObserver', SilentObserver);
  vi.stubGlobal('ResizeObserver', SilentObserver);
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: function showModal(this: HTMLDialogElement): void {
      this.setAttribute('open', '');
    },
  });
}

function listShownTexts(): readonly string[] {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
  const shown: string[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (!(node instanceof Element) || node instanceof HTMLOptionElement) continue;
    if (node instanceof HTMLSelectElement) {
      const chosen = node.selectedOptions[0]?.textContent ?? '';
      if (chosen !== '') shown.push(`${node.ariaLabel ?? node.id}: ${chosen}`);
      continue;
    }
    const ownText = [...node.childNodes]
      .filter((child) => child.nodeType === Node.TEXT_NODE)
      .map((child) => child.textContent)
      .join('');
    shown.push(ownText.trim(), node.getAttribute('aria-label')?.trim() ?? '');
  }
  return shown.filter((text) => text.length > 0);
}

function listStatements(shown: ShownTexts): readonly string[] {
  return shown.flatMap((text) => text.split(/\s·\s/));
}

function listStatementsByView(shown: ShownByView): readonly string[] {
  return [...shown].flatMap(([view, texts]) =>
    listStatements(texts).map((statement) => `${view}: ${statement}`),
  );
}

function listLostWarnings(whole: ReadonlySet<string>, shown: ShownByView): readonly string[] {
  const texts = new Set(listStatements([...shown.values()].flat()));
  return QUALIFIED_STATEMENTS.filter(
    ({ statement, warning }) =>
      whole.has(warning) &&
      !texts.has(warning) &&
      [...texts].some((text) => text.startsWith(statement)),
  ).map(({ warning }) => `lost: ${warning}`);
}

function findBandList(read: string): BandCollectionName | null {
  const group = READ_GROUPS[read];
  return group?.kind === 'on-the-phone' ? group.collection : null;
}

// @FollowsBlueprint test-component-render
describe('a page with one read missing, while the others answer', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stubBrowserMissingFromJsdom();
    rememberSessionMarker();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    history.replaceState(null, '', '/');
  });

  async function visit(address: string, failing: string | null) {
    const requested: string[] = [];
    const readByScreen = new Set<string>();
    const unanswered = new Set<string>();
    stub = stubFetch(async (request) => {
      const { pathname, search } = new URL(request.url);
      if (request.method !== 'GET') return jsonResponse({});
      requested.push(`${pathname}${search}`);
      if (`${pathname}${search}` === failing) return jsonResponse({ error: 'refused' }, 400);
      const body = readBody(pathname);
      if (body === undefined) unanswered.add(pathname);
      return body === undefined ? jsonResponse({}, 404) : jsonResponse(body);
    });
    history.replaceState(null, '', address);
    const client = createIsolatedQueryClient();
    render(
      <BandProvider client={client} memberId={ADA}>
        <App />
      </BandProvider>,
    );
    await whenBandStarted();
    const settle = async (): Promise<void> => {
      let quietTurns = 0;
      for (let turn = 0; turn < SETTLE_TURNS && quietTurns < 3; turn += 1) {
        await act(() => new Promise((resolve) => setTimeout(resolve, 2)));
        quietTurns = client.isFetching() === 0 ? quietTurns + 1 : 0;
      }
      for (const query of client.getQueryCache().getAll()) {
        if (isShownOnScreen(query)) readByScreen.add(query.queryHash);
      }
    };
    await settle();
    const shown = new Map<string, ShownTexts>([[FIRST_VIEW, listShownTexts()]]);
    const names = screen.queryAllByRole('tab').map((tab) => tab.textContent);
    for (const name of names) {
      const tab = screen.queryAllByRole('tab').find(({ textContent }) => textContent === name);
      if (tab === undefined) continue;
      fireEvent.click(tab);
      await settle();
      shown.set(name, listShownTexts());
    }
    cleanup();
    stub.restore();
    const isOfTheScreen = (read: string): boolean => {
      const list = findBandList(read);
      const isAskedTwice = requested.indexOf(read) !== requested.lastIndexOf(read);
      return list === null || isAskedTwice || readByScreen.has(hashKey(bandListKey(list)));
    };
    return { shown, reads: new Set(requested.filter(isOfTheScreen)), unanswered };
  }

  const readsByAddress = new Map<string, ReadonlySet<string>>();
  const statementsByAddress = new Map<string, ReadonlySet<string>>();

  it('has an answer for every read of every page', async () => {
    const unanswered: string[] = [];
    for (const address of ADDRESSES) {
      const visited = await visit(address, null);
      unanswered.push(...visited.unanswered);
      readsByAddress.set(address, visited.reads);
      const texts = [...visited.shown.values()].flat();
      statementsByAddress.set(address, new Set(listStatements(texts)));
    }
    expect(unanswered).toEqual([]);
  }, 60_000);

  it.each(ADDRESSES)(
    'says nothing on %s that no page says once everything is read',
    async (address) => {
      const statements: Record<string, readonly string[]> = {};
      const reads = readsByAddress.get(address);
      if (reads === undefined) throw new Error(`${address} was never read whole`);
      const trueHere = statementsByAddress.get(address);
      const trueSomewhere = new Set([...statementsByAddress.values()].flatMap((said) => [...said]));
      const isTrue = (statement: string): boolean =>
        ALWAYS_TRUE.has(statement) ||
        trueHere?.has(statement) === true ||
        (trueSomewhere.has(statement) && !ABSENCES.has(statement));
      for (const read of reads) {
        const { shown } = await visit(address, read);
        const added = listStatementsByView(shown).filter(
          (statement) => !isTrue(statement.slice(statement.indexOf(': ') + 2)),
        );
        const problems = [...added, ...listLostWarnings(trueHere ?? new Set(), shown)];
        if (problems.length > 0) statements[read] = problems;
      }
      expect(statements).toEqual({});
    },
    60_000,
  );
});
