import { type BandCollectionName, READ_GROUPS } from '@domain/read-group.core';
import { hashKey } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { i18next } from './i18n/i18n.setup';
import { App } from './App';
import { passTime, passTimeUntil, startFakeClock } from './fake-clock.test-utils';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from './lib/queries/queries.test-utils';
import { rememberSessionMarker } from './lib/session-marker.adapter';
import { BandProvider } from './lib/band/band-provider.test-utils';
import { readBandStatus } from './lib/band/band.setup';
import { bandListKey } from './lib/band/band-lists.core';
import { isShownOnScreen } from './lib/failure-notice.core';
import {
  ADA,
  listAddresses,
  listShownTexts,
  readBody,
  stubBrowserMissingFromJsdom,
} from './one-missing-read.test-utils';

const FIRST_VIEW = 'the page as it opens';
const SETTLE_TURNS = 60;
const QUIET_TURNS = 3;
const TURN_MS = 2;
const LONGEST_START_MS = 5_000;
const WALK_TIMEOUT_MS = 60_000;
const VIEW_SEPARATOR = ': ';
const WALKED_READS = '../../test/__snapshots__/one-missing-read.txt';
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

function listStatements(shown: ShownTexts): readonly string[] {
  return shown.flatMap((text) => text.split(/\s·\s/));
}

function listStatementsByView(shown: ShownByView): readonly string[] {
  return [...shown].flatMap(([view, texts]) =>
    listStatements(texts).map((statement) => `${view}${VIEW_SEPARATOR}${statement}`),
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

export function describePagesWithOneReadMissing(isWalked: (address: string) => boolean): void {
  describe('a page with one read missing, while the others answer', () => {
    let stub: FetchStub | null = null;

    beforeEach(() => {
      startFakeClock();
      stubBrowserMissingFromJsdom();
      rememberSessionMarker();
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
      history.replaceState(null, '', '/');
    });

    async function visit(address: string, failing: string | null) {
      const requested: string[] = [];
      const readByScreen = new Set<string>();
      const unanswered = new Set<string>();
      stub = stubFetch((request) => {
        const { pathname, search } = new URL(request.url);
        if (request.method !== 'GET') return Promise.resolve(jsonResponse({}));
        requested.push(`${pathname}${search}`);
        if (`${pathname}${search}` === failing)
          return Promise.resolve(jsonResponse({ error: 'refused' }, 400));
        const body = readBody(pathname);
        if (body === undefined) unanswered.add(pathname);
        return Promise.resolve(body === undefined ? jsonResponse({}, 404) : jsonResponse(body));
      });
      history.replaceState(null, '', address);
      const client = createIsolatedQueryClient();
      render(
        <BandProvider client={client} memberId={ADA}>
          <App />
        </BandProvider>,
      );
      await passTimeUntil(() => expect(readBandStatus()).toBe('started'), {
        stepMs: 1,
        longestMs: LONGEST_START_MS,
      });
      const settle = async (): Promise<void> => {
        let quietTurns = 0;
        for (let turn = 0; turn < SETTLE_TURNS && quietTurns < QUIET_TURNS; turn += 1) {
          await passTime(TURN_MS);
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

    it(
      'has an answer for every read of every page',
      async () => {
        const unanswered: string[] = [];
        for (const address of ADDRESSES) {
          const visited = await visit(address, null);
          unanswered.push(...visited.unanswered);
          readsByAddress.set(address, visited.reads);
          const texts = [...visited.shown.values()].flat();
          statementsByAddress.set(address, new Set(listStatements(texts)));
        }
        expect(unanswered).toEqual([]);
        const walked = [...readsByAddress].map(([address, reads]) =>
          [address, ...[...reads].toSorted()].join('\n  '),
        );
        await expect(`${walked.join('\n')}\n`).toMatchFileSnapshot(WALKED_READS);
      },
      WALK_TIMEOUT_MS,
    );

    it.each(ADDRESSES.filter(isWalked))(
      'says nothing on %s that no page says once everything is read',
      async (address) => {
        const statements: Record<string, readonly string[]> = {};
        const reads = readsByAddress.get(address);
        if (reads === undefined) throw new Error(`${address} was never read whole`);
        const trueHere = statementsByAddress.get(address);
        const trueSomewhere = new Set(
          [...statementsByAddress.values()].flatMap((said) => [...said]),
        );
        const isTrue = (statement: string): boolean =>
          ALWAYS_TRUE.has(statement) ||
          trueHere?.has(statement) === true ||
          (trueSomewhere.has(statement) && !ABSENCES.has(statement));
        for (const read of reads) {
          const { shown } = await visit(address, read);
          const added = listStatementsByView(shown).filter(
            (statement) =>
              !isTrue(statement.slice(statement.indexOf(VIEW_SEPARATOR) + VIEW_SEPARATOR.length)),
          );
          const problems = [...added, ...listLostWarnings(trueHere ?? new Set(), shown)];
          if (problems.length > 0) statements[read] = problems;
        }
        expect(statements).toEqual({});
      },
      WALK_TIMEOUT_MS,
    );
  });
}

export function isPageOfSessions(address: string): boolean {
  return address.startsWith('/sessions');
}
