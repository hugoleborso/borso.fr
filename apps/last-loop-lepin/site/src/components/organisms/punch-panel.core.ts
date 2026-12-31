import { MINIMUM_INTERVAL_MINUTES } from '@domain/edition-limits.core';
import { buildBibText, buildRunnerBibLabel } from '@domain/bib-label.core';
import type { RankedRunnerDto } from '../../lib/race.types';
import type { SendSubject } from './admin-errors.core';

const MINUTES_TO_MS = 60_000;
const LATE_PROGRESS_THRESHOLD = 0.85;

export interface PunchLoopClock {
  readonly currentLoopIndex: number;
  readonly progressInLoop: number;
  readonly minutesToNextTop: number;
}

export function projectPunchLoopClock(
  startsAt: string,
  intervalMinutes: number,
  nowMs: number,
): PunchLoopClock {
  const loopMs = Math.max(intervalMinutes, MINIMUM_INTERVAL_MINUTES) * MINUTES_TO_MS;
  const elapsedMs = Math.max(0, nowMs - new Date(startsAt).getTime());
  const progressInLoop = (elapsedMs % loopMs) / loopMs;
  return {
    currentLoopIndex: Math.floor(elapsedMs / loopMs) + 1,
    progressInLoop,
    minutesToNextTop: Math.max(0, Math.ceil(((1 - progressInLoop) * loopMs) / MINUTES_TO_MS)),
  };
}

export interface PunchOverlay {
  readonly loopIndex: number;
  readonly runnerSlugs: ReadonlySet<string>;
}

export const EMPTY_PUNCH_OVERLAY: PunchOverlay = { loopIndex: 0, runnerSlugs: new Set() };

function overlayFor(overlay: PunchOverlay, loopIndex: number): ReadonlySet<string> {
  if (overlay.loopIndex !== loopIndex) return new Set();
  return overlay.runnerSlugs;
}

/**
 * @Blueprint core-optimistic-overlay
 * @BlueprintName Core Optimistic Overlay
 * @BlueprintUsage Use for the local state that shows a write as applied before the server confirms it.
 * @BlueprintDescription Returns a new `PunchOverlay` rather than mutating one, and stamps it with the loop index it belongs to. `overlayFor` reads the set back only when the stored loop still matches the loop being asked about, so an overlay from an earlier loop stops applying on its own and no timer, effect, or reset call has to clear it. The mirror function `withoutPendingPunch` undoes one entry on a rejected write.
 */
export function withPendingPunch(
  overlay: PunchOverlay,
  loopIndex: number,
  runnerSlug: string,
): PunchOverlay {
  const runnerSlugs = new Set(overlayFor(overlay, loopIndex));
  runnerSlugs.add(runnerSlug);
  return { loopIndex, runnerSlugs };
}

export function withoutPendingPunch(
  overlay: PunchOverlay,
  loopIndex: number,
  runnerSlug: string,
): PunchOverlay {
  const runnerSlugs = new Set(overlayFor(overlay, loopIndex));
  runnerSlugs.delete(runnerSlug);
  return { loopIndex, runnerSlugs };
}

export function withPunchBack(
  overlay: PunchOverlay,
  loopIndex: number,
  runnerSlug: string,
): PunchOverlay {
  if (overlay.loopIndex !== loopIndex) return overlay;
  return withPendingPunch(overlay, loopIndex, runnerSlug);
}

export interface PunchTile {
  readonly entry: RankedRunnerDto;
  readonly isPunched: boolean;
  readonly isLate: boolean;
  readonly closedLoopCount: number;
}

/**
 * @Blueprint core-view-projection
 * @BlueprintName Core View Projection
 * @BlueprintUsage Use for turning fetched data plus the current time into the exact list a component maps over.
 * @BlueprintDescription Takes the standings, the loop clock and the optimistic overlay, and returns one `PunchTile` per runner still racing, with every derived flag already decided. The component only maps the result, so the rules about what counts as punched and what counts as late are covered by a test that calls this function with values. Time arrives as the already projected `PunchLoopClock` rather than as `new Date()`, which is what keeps the projection deterministic.
 */
export function listPunchTiles(
  ranked: readonly RankedRunnerDto[],
  clock: PunchLoopClock,
  overlay: PunchOverlay,
): readonly PunchTile[] {
  const pending = overlayFor(overlay, clock.currentLoopIndex);
  const tiles: PunchTile[] = [];
  for (const entry of ranked) {
    if (entry.status.kind !== 'in-race') continue;
    const isPunchedOnServer = entry.status.lastLoop >= clock.currentLoopIndex;
    const isPunched = isPunchedOnServer || pending.has(entry.runner.slug);
    tiles.push({
      entry,
      isPunched,
      isLate: !isPunched && clock.progressInLoop > LATE_PROGRESS_THRESHOLD,
      closedLoopCount: entry.status.lastLoop,
    });
  }
  return tiles;
}

export type PunchTileTone = 'pending' | 'punched' | 'late';

export function selectPunchTileTone(isPunched: boolean, isLate: boolean): PunchTileTone {
  if (isPunched) return 'punched';
  if (isLate) return 'late';
  return 'pending';
}

export const FINISH_PLACE = 'finish';

export type PunchMode = 'grid' | 'keypad';

export interface StationPassageView {
  readonly runnerSlug: string;
  readonly stationId: string;
  readonly loopIndex: number;
}

export function collectStationPassers(
  passages: readonly StationPassageView[],
  stationId: string,
  loopIndex: number,
): ReadonlySet<string> {
  return new Set(
    passages
      .filter((passage) => passage.stationId === stationId && passage.loopIndex === loopIndex)
      .map((passage) => passage.runnerSlug),
  );
}

// @FollowsBlueprint core-view-projection
export function listStationTiles(
  ranked: readonly RankedRunnerDto[],
  clock: PunchLoopClock,
  overlay: PunchOverlay,
  passers: ReadonlySet<string>,
): readonly PunchTile[] {
  const pending = overlayFor(overlay, clock.currentLoopIndex);
  const tiles: PunchTile[] = [];
  for (const entry of ranked) {
    if (entry.status.kind !== 'in-race') continue;
    tiles.push({
      entry,
      isPunched: passers.has(entry.runner.slug) || pending.has(entry.runner.slug),
      isLate: false,
      closedLoopCount: entry.status.lastLoop,
    });
  }
  return tiles;
}

export function countPunchedTiles(tiles: readonly PunchTile[]): number {
  return tiles.filter((tile) => tile.isPunched).length;
}

export type PunchTileFilter = 'to-punch' | 'punched';

export function filterPunchTiles<Tile extends PunchTile>(
  tiles: readonly Tile[],
  filter: PunchTileFilter,
  slugsKeptInPlace: ReadonlySet<string>,
): readonly Tile[] {
  if (filter === 'punched') return tiles.filter((tile) => tile.isPunched);
  return tiles.filter((tile) => !tile.isPunched || slugsKeptInPlace.has(tile.entry.runner.slug));
}

export interface PunchPanelFacts {
  readonly ranked: readonly RankedRunnerDto[];
  readonly clock: PunchLoopClock;
  readonly overlay: PunchOverlay;
  readonly stationId: string | null;
  readonly passages: readonly StationPassageView[] | undefined;
  readonly isBeingMarked: (runnerSlug: string) => boolean;
  readonly filter: PunchTileFilter;
  readonly slugsKeptInPlace: ReadonlySet<string>;
  readonly isFinishPrompted: boolean;
  readonly isFailureShown: boolean;
}

export interface PunchTileView extends PunchTile {
  readonly tone: PunchTileTone;
  readonly isHeld: boolean;
}

export interface PunchPanelView {
  readonly tiles: readonly PunchTileView[];
  readonly shownTiles: readonly PunchTileView[];
  readonly counts: { readonly punched: number; readonly toPunch: number } | null;
  readonly isTicketTight: boolean;
  readonly isNobodyNoteShown: boolean;
}

// @FollowsBlueprint core-view-projection
export function describePunchPanel(facts: PunchPanelFacts): PunchPanelView {
  const { ranked, clock, overlay, stationId, passages } = facts;
  const isAtFinish = stationId === null;
  const passers =
    isAtFinish || passages === undefined
      ? new Set<string>()
      : collectStationPassers(passages, stationId, clock.currentLoopIndex);
  const marked = isAtFinish
    ? listPunchTiles(ranked, clock, overlay)
    : listStationTiles(ranked, clock, overlay, passers);
  const tiles = marked.map((tile) => ({
    ...tile,
    tone: selectPunchTileTone(tile.isPunched, tile.isLate),
    isHeld:
      facts.isBeingMarked(tile.entry.runner.slug) ||
      (tile.isPunched && facts.slugsKeptInPlace.has(tile.entry.runner.slug)),
  }));
  const punched = countPunchedTiles(tiles);
  return {
    tiles,
    shownTiles: filterPunchTiles(tiles, facts.filter, facts.slugsKeptInPlace),
    counts:
      isAtFinish || passages !== undefined ? { punched, toPunch: tiles.length - punched } : null,
    isTicketTight: facts.isFinishPrompted || facts.isFailureShown,
    isNobodyNoteShown: tiles.length === 0 && !facts.isFinishPrompted,
  };
}

export function selectRunnerBibLabel(bib: number | null): string {
  if (bib === null) return '';
  return buildRunnerBibLabel(bib);
}

export function selectRunnerBibText(bib: number | null): string {
  if (bib === null) return '';
  return buildBibText(bib);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value instanceof Object;
}

export function readPunchId(body: unknown): string | null {
  const punch = isRecord(body) ? body.punch : null;
  if (!isRecord(punch)) return null;
  return typeof punch.id === 'string' ? punch.id : null;
}

export type LastMark =
  | {
      readonly kind: 'punch';
      readonly punchId: string;
      readonly runnerSlug: string;
      readonly name: string;
      readonly label: string;
      readonly loopIndex: number;
    }
  | {
      readonly kind: 'passage';
      readonly stationId: string;
      readonly runnerSlug: string;
      readonly name: string;
      readonly label: string;
      readonly loopIndex: number;
    };

export interface UndoRequests {
  readonly voidPunch: {
    readonly punchId: string;
    readonly editionSlug: string;
    readonly runnerSlug: string;
  } | null;
  readonly deletePassage: {
    readonly editionSlug: string;
    readonly runnerSlug: string;
    readonly loopIndex: number;
    readonly stationId: string;
  } | null;
}

export function buildUndoRequests(mark: LastMark, editionSlug: string): UndoRequests {
  if (mark.kind === 'punch') {
    return {
      voidPunch: { punchId: mark.punchId, editionSlug, runnerSlug: mark.runnerSlug },
      deletePassage: null,
    };
  }
  return {
    voidPunch: null,
    deletePassage: {
      editionSlug,
      runnerSlug: mark.runnerSlug,
      loopIndex: mark.loopIndex,
      stationId: mark.stationId,
    },
  };
}

export function describeRunnerForPunch(runner: {
  readonly bib: number | null;
  readonly displayName: string;
}): string {
  return `${selectRunnerBibLabel(runner.bib)} ${runner.displayName}`.trim();
}

interface PunchedRunner {
  readonly runnerSlug: string;
  readonly stationId?: undefined;
}

interface PassedStation {
  readonly runnerSlug: string;
  readonly stationId: string;
  readonly loopIndex: number;
}

export function selectMarkFact(mark: PunchedRunner | PassedStation): SendSubject['fact'] {
  return mark.stationId === undefined
    ? `punch:${mark.runnerSlug}`
    : `passage:${mark.stationId}:${String(mark.loopIndex)}:${mark.runnerSlug}`;
}
