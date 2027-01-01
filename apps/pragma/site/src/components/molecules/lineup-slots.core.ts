/** @Feature setlists */

import type { InstrumentIcon } from '@domain/instrument.core';
import type { IconName } from '../atoms/Icon';

export const INSTRUMENT_ICON_GLYPH = {
  'mic-vocal': 'micVocal',
  guitar: 'guitar',
  bass: 'bass',
  piano: 'piano',
  drum: 'drum',
  music: 'music',
  choir: 'choir',
  brass: 'brass',
  wind: 'wind',
  strings: 'strings',
  synth: 'synth',
  stage: 'stage',
  sparkles: 'sparkles',
  heart: 'heart',
  flame: 'flame',
  lightning: 'lightning',
  crown: 'crown',
  sun: 'sun',
} satisfies Record<InstrumentIcon, IconName>;

const GENERIC_INSTRUMENT_ICON: InstrumentIcon = 'music';

export interface WordedInstrument {
  readonly id: string;
  readonly icon: InstrumentIcon;
}

function selectSharedIcons(instruments: readonly WordedInstrument[]): ReadonlySet<InstrumentIcon> {
  const seen = new Set<InstrumentIcon>();
  const shared = new Set<InstrumentIcon>();
  for (const instrument of instruments) {
    if (seen.has(instrument.icon)) shared.add(instrument.icon);
    seen.add(instrument.icon);
  }
  return shared;
}

// @FollowsBlueprint core-decision
export function selectInstrumentIdsNamedInWords(
  instruments: readonly WordedInstrument[],
): ReadonlySet<string> {
  const sharedIcons = selectSharedIcons(instruments);
  return new Set(
    instruments
      .filter(
        (instrument) =>
          instrument.icon === GENERIC_INSTRUMENT_ICON || sharedIcons.has(instrument.icon),
      )
      .map((instrument) => instrument.id),
  );
}

export const LINEUP_SLOT_WIDTH_PX = 24;
export const OVERFLOW_COUNTER_WIDTH_PX = 24;
const NO_OVERFLOW = 0;

export interface SlotInstrument {
  readonly id: string;
  readonly name: string;
  readonly icon: InstrumentIcon;
  readonly position: number;
}

export interface SlotMember {
  readonly id: string;
  readonly color: string;
}

export interface LineupSlot {
  readonly slotKey: string;
  readonly instrumentName: string;
  readonly glyph: IconName;
  readonly holderColor: string;
}

export interface LineupColumnView {
  readonly slots: readonly LineupSlot[];
  readonly isUnassigned: boolean;
}

export type LineupColumnKind = 'empty' | 'filled';

export interface LineupSlotsView {
  readonly slots: readonly LineupSlot[];
  readonly overflowCount: number;
  readonly hasOverflow: boolean;
  readonly overflowInstrumentNames: readonly string[];
}

export interface BuildLineupColumnInput {
  readonly instruments: readonly SlotInstrument[];
  readonly lineup: Readonly<Record<string, readonly string[]>> | null;
  readonly members: readonly SlotMember[];
}

function byPositionThenName(left: SlotInstrument, right: SlotInstrument): number {
  if (left.position !== right.position) return left.position - right.position;
  return left.name.localeCompare(right.name);
}

// @FollowsBlueprint core-projection
export function buildLineupColumn(input: BuildLineupColumnInput): LineupColumnView {
  const { lineup } = input;
  if (lineup === null) return { slots: [], isUnassigned: false };
  const slots = [...input.instruments].sort(byPositionThenName).flatMap((instrument) =>
    input.members
      .filter((member) => lineup[member.id]?.includes(instrument.id) === true)
      .map((member): LineupSlot => ({
        slotKey: `${instrument.id}:${member.id}`,
        instrumentName: instrument.name,
        glyph: INSTRUMENT_ICON_GLYPH[instrument.icon],
        holderColor: member.color,
      })),
  );
  const isUnassigned = Object.values(lineup).every((instrumentIds) => instrumentIds.length === 0);
  return { slots, isUnassigned };
}

export function selectLineupColumnKind(column: LineupColumnView): LineupColumnKind {
  return column.isUnassigned ? 'empty' : 'filled';
}

export function naturalColumnWidth(column: LineupColumnView): number | 'auto' {
  if (column.isUnassigned) return 'auto';
  return column.slots.length * LINEUP_SLOT_WIDTH_PX;
}

export function slotsFittingWidth(slotCount: number, availableWidthPx: number | null): number {
  if (availableWidthPx === null) return slotCount;
  if (slotCount * LINEUP_SLOT_WIDTH_PX <= availableWidthPx) return slotCount;
  const roomBesideTheCounter = availableWidthPx - OVERFLOW_COUNTER_WIDTH_PX;
  return Math.max(0, Math.floor(roomBesideTheCounter / LINEUP_SLOT_WIDTH_PX));
}

// @FollowsBlueprint core-projection
export function sliceColumnToWidth(
  column: LineupColumnView,
  availableWidthPx: number | null,
): LineupSlotsView {
  const fitting = slotsFittingWidth(column.slots.length, availableWidthPx);
  const overflowInstrumentNames = column.slots.slice(fitting).map((slot) => slot.instrumentName);
  return {
    slots: column.slots.slice(0, fitting),
    overflowCount: overflowInstrumentNames.length,
    hasOverflow: overflowInstrumentNames.length > NO_OVERFLOW,
    overflowInstrumentNames,
  };
}

export const EVERYONE_KEY = 'everyone';

// @FollowsBlueprint core-decision
export function selectChosenInstrumentIds(
  instruments: readonly { readonly id: string }[],
  chosenKeys: ReadonlySet<string | number>,
  selectedIds: readonly string[],
): string[] {
  const isEveryonePicked = chosenKeys.has(EVERYONE_KEY) && selectedIds.length > 0;
  if (isEveryonePicked) return [];
  return instruments.map(({ id }) => id).filter((id) => chosenKeys.has(id));
}

export interface ChipPlace {
  readonly isFocusedOnOpen: boolean;
  readonly rowIndex: number;
  readonly instrumentIndex: number;
}

export function isChipFocused({ isFocusedOnOpen, rowIndex, instrumentIndex }: ChipPlace): boolean {
  return isFocusedOnOpen && rowIndex === 0 && instrumentIndex === 0;
}
