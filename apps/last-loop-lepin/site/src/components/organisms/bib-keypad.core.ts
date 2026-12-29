import { RELAY_BIB_OFFSET } from '@domain/registration-limits.core';
import type { RunnerDto } from '../../lib/race.types';
import type { PunchTileView } from './punch-panel.core';

export interface BibKeypadState {
  readonly digits: string;
  readonly isRelay: boolean;
}

export type BibKeypadKey =
  | { readonly type: 'digit'; readonly digit: string }
  | { readonly type: 'delete' }
  | { readonly type: 'relay' }
  | { readonly type: 'clear' };

export const EMPTY_BIB_KEYPAD: BibKeypadState = { digits: '', isRelay: false };

const MAXIMUM_BIB_DIGITS = 3;
const LEADING_ZERO = '0';
const RELAY_PREFIX = 'R';

function pressDigit(state: BibKeypadState, digit: string): BibKeypadState {
  if (state.digits.length >= MAXIMUM_BIB_DIGITS) return state;
  if (state.digits === '' && digit === LEADING_ZERO) return state;
  return { ...state, digits: state.digits + digit };
}

function pressDelete(state: BibKeypadState): BibKeypadState {
  if (state.digits === '') return EMPTY_BIB_KEYPAD;
  return { ...state, digits: state.digits.slice(0, -1) };
}

// @FollowsBlueprint core-client-state-machine
export function pressBibKey(state: BibKeypadState, key: BibKeypadKey): BibKeypadState {
  switch (key.type) {
    case 'digit':
      return pressDigit(state, key.digit);
    case 'delete':
      return pressDelete(state);
    case 'relay':
      return { ...state, isRelay: !state.isRelay };
    case 'clear':
      return EMPTY_BIB_KEYPAD;
  }
}

export function selectTypedBib(state: BibKeypadState): number | null {
  if (state.digits === '') return null;
  const typed = Number(state.digits);
  return state.isRelay ? RELAY_BIB_OFFSET + typed : typed;
}

export function formatTypedBib(state: BibKeypadState): string {
  return state.isRelay ? `${RELAY_PREFIX}${state.digits}` : state.digits;
}

export function findByBib<Candidate extends { readonly bib: number | null }>(
  candidates: readonly Candidate[],
  bib: number | null,
): Candidate | null {
  if (bib === null) return null;
  return candidates.find((candidate) => candidate.bib === bib) ?? null;
}

export type TypedBibOutcome = 'nothing-typed' | 'unknown' | 'already-punched' | 'to-punch';

export interface BibKeypadView {
  readonly typed: string;
  readonly runner: RunnerDto | null;
  readonly outcome: TypedBibOutcome;
  readonly canPunch: boolean;
}

export function isKeypadPacked(tiles: readonly PunchTileView[], isTight: boolean): boolean {
  return isTight || tiles.length === 0;
}

// @FollowsBlueprint core-view-projection
export function describeBibKeypad(
  tiles: readonly PunchTileView[],
  state: BibKeypadState,
): BibKeypadView {
  const typed = formatTypedBib(state);
  const candidates = tiles.map((tile) => ({ bib: tile.entry.runner.bib, tile }));
  const match = findByBib(candidates, selectTypedBib(state));
  if (match === null) {
    const outcome = typed === '' ? 'nothing-typed' : 'unknown';
    return { typed, runner: null, outcome, canPunch: false };
  }
  const { runner } = match.tile.entry;
  if (match.tile.isPunched) return { typed, runner, outcome: 'already-punched', canPunch: false };
  return { typed, runner, outcome: 'to-punch', canPunch: !match.tile.isHeld };
}

export type BibKeypadKeyKind = 'digit' | 'relay' | 'delete';

const ARIA_LABEL_KEY_BY_KIND = {
  digit: 'admin.punch.keypad.key-digit',
  relay: 'admin.punch.keypad.key-relay',
  delete: 'admin.punch.keypad.key-delete',
} as const satisfies Readonly<Record<BibKeypadKeyKind, string>>;

// @FollowsBlueprint core-lookup-table
export function selectKeypadAriaLabelKey(
  kind: BibKeypadKeyKind,
): (typeof ARIA_LABEL_KEY_BY_KIND)[BibKeypadKeyKind] {
  return ARIA_LABEL_KEY_BY_KIND[kind];
}
