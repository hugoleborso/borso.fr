import { isFixedStageObject, type StageObject } from '@domain/stage-plot.core';
import type { ParseKeys } from 'i18next';
import type { StageViewKey } from '../../lib/stage-geometry.core';
import type { StageScenery } from '../../lib/stage-interaction.core';
import {
  type ChannelKind,
  CONSOLE,
  findStageCable,
  listConnectedObjects,
  listLitCables,
  listStageChannels,
  STAGE_CHANNELS,
} from '../../lib/stage-wiring.core';
import { type GearPageItem, gearHoldingChoiceKey } from './gear-page.core';

export interface StageGearItem extends GearPageItem {
  readonly isInstalled: boolean;
  readonly stageObject: StageObject | null;
  readonly model: string | null;
}

export interface StageMember {
  readonly id: string;
  readonly firstName: string;
  readonly color: string;
}

export const NOBODY_HOLDER_KEY = 'to_find';
export const VENUE_HOLDER_KEY = 'asked_of_venue';

const FULL_PERCENT = 100;

export function isStagedGear(
  items: readonly { readonly stageObject: StageObject | null }[],
): boolean {
  return items.some((item) => item.stageObject !== null);
}

export function listBandGear<Item extends { readonly stageObject: StageObject | null }>(
  items: readonly Item[],
): readonly Item[] {
  return items.filter((item) => !isFixedStageObject(item.stageObject));
}

export interface HolderTile {
  readonly holderKey: string;
  readonly member: StageMember | null;
  readonly installedCount: number;
  readonly totalCount: number;
  readonly installedPercent: number;
}

// @FollowsBlueprint core-view-projection
export function listHolderTiles(
  items: readonly StageGearItem[],
  members: readonly StageMember[],
): readonly HolderTile[] {
  const bandGear = listBandGear(items);
  const summarize = (holderKey: string, member: StageMember | null): HolderTile => {
    const held = bandGear.filter((item) => gearHoldingChoiceKey(item) === holderKey);
    const installedCount = held.filter((item) => item.isInstalled).length;
    return {
      holderKey,
      member,
      installedCount,
      totalCount: held.length,
      installedPercent: held.length === 0 ? 0 : (installedCount / held.length) * FULL_PERCENT,
    };
  };
  return [
    ...members.map((member) => summarize(member.id, member)),
    summarize(VENUE_HOLDER_KEY, null),
    summarize(NOBODY_HOLDER_KEY, null),
  ];
}

export function keepHolderOfTile(
  tiles: readonly HolderTile[],
  pickedKey: string | null,
): string | null {
  return tiles.find(({ holderKey }) => holderKey === pickedKey)?.holderKey ?? null;
}

export interface StageListScope {
  readonly holderKey: string | null;
  readonly isInstalledHidden: boolean;
}

export function listStageRows<Item extends StageGearItem>(
  items: readonly Item[],
  { holderKey, isInstalledHidden }: StageListScope,
): readonly Item[] {
  return listBandGear(items)
    .filter((item) => holderKey === null || gearHoldingChoiceKey(item) === holderKey)
    .filter((item) => !(isInstalledHidden && item.isInstalled))
    .toSorted((left, right) => left.position - right.position || left.id.localeCompare(right.id));
}

export function findSelectedItem<Item extends StageGearItem>(
  items: readonly Item[],
  selectedKey: string | null,
): Item | null {
  if (selectedKey === null) return null;
  return items.find((item) => item.id === selectedKey || item.stageObject === selectedKey) ?? null;
}

export function listItemsOf<Item extends StageGearItem>(
  items: readonly Item[],
  stageObjects: readonly StageObject[],
): readonly Item[] {
  return stageObjects.flatMap((stageObject) =>
    items.filter((item) => item.stageObject === stageObject),
  );
}

export function listConnectedItems<Item extends StageGearItem>(
  items: readonly Item[],
  stageObject: StageObject | null,
): readonly Item[] {
  return listItemsOf(items, listConnectedObjects(stageObject));
}

export interface StageLayers {
  readonly cables: boolean;
  readonly names: boolean;
  readonly musicians: boolean;
}

export type StageLayer = keyof StageLayers;

export const STAGE_LAYERS: readonly StageLayer[] = ['cables', 'names', 'musicians'];

export const STAGE_LAYER_LABEL_KEY = {
  cables: 'gear.stage.layers.cables',
  names: 'gear.stage.layers.names',
  musicians: 'gear.stage.layers.musicians',
} as const satisfies Readonly<Record<StageLayer, ParseKeys>>;

export const STAGE_VIEW_LABEL_KEY = {
  audience: 'gear.stage.views.audience',
  top: 'gear.stage.views.top',
  guitar: 'gear.stage.views.guitar',
  drums: 'gear.stage.views.drums',
  piano: 'gear.stage.views.piano',
  bass: 'gear.stage.views.bass',
  console: 'gear.stage.views.console',
} as const satisfies Readonly<Record<StageViewKey, ParseKeys>>;

export const CHANNEL_LABEL_KEY = {
  input: 'gear.stage.channel.input',
  aux: 'gear.stage.channel.aux',
  output: 'gear.stage.channel.output',
} as const satisfies Readonly<Record<ChannelKind, ParseKeys>>;

export interface StageFocus {
  readonly selected: StageObject | null;
  readonly filtered: readonly StageObject[] | null;
}

export function selectStageFocus(
  items: readonly StageGearItem[],
  selectedItem: StageGearItem | null,
  holderKey: string | null,
): StageFocus {
  if (selectedItem !== null) return { selected: selectedItem.stageObject, filtered: null };
  if (holderKey === null) return { selected: null, filtered: null };
  const held = listStageRows(items, { holderKey, isInstalledHidden: false });
  return {
    selected: null,
    filtered: held.flatMap((item) => (item.stageObject === null ? [] : [item.stageObject])),
  };
}

export function selectStageScenery(
  items: readonly StageGearItem[],
  focus: StageFocus,
  layers: StageLayers,
): Omit<StageScenery, 'isBriefVisit'> {
  const litObjects = focus.selected === null ? focus.filtered : listLitCables(focus.selected);
  return {
    selected: focus.selected,
    litObjects,
    listedObjects: items.flatMap((item) => (item.stageObject === null ? [] : [item.stageObject])),
    areCablesShown: layers.cables,
    areMusiciansShown: layers.musicians,
  };
}

const NAMED_FIRST: readonly StageObject[] = [
  'lead-voice-mic',
  'guitar-voice-mic',
  'bass-voice-mic',
  'piano-voice-mic',
  'drums-voice-mic',
  'console',
  'keyboard',
  'guitar-amp',
  'centre-monitor',
  'right-monitor',
  'bass-di',
  'guitar-amp-mic',
  'kick-mic',
  'snare-mic',
  'left-speaker',
  'right-speaker',
  'guitar-pedal',
  'sustain-pedal',
  'bass-receiver',
  'guitar-receiver',
  'left-wall-socket',
  'right-wall-socket',
  'guitar-power-strip',
  'right-power-strip',
  'centre-power-strip',
  'cable-tape',
];

export type StageLabelTone = 'picked' | 'installed' | 'plain';

export interface StageLabel {
  readonly stageObject: StageObject;
  readonly text: string;
  readonly channels: string;
  readonly tone: StageLabelTone;
  readonly isPinned: boolean;
}

export const CHANNEL_SEPARATOR = ' · ';

export function formatChannels(stageObject: StageObject | null): string {
  return listStageChannels(stageObject).join(CHANNEL_SEPARATOR);
}

function selectLabelTone(isPicked: boolean, isInstalled: boolean): StageLabelTone {
  if (isPicked) return 'picked';
  return isInstalled ? 'installed' : 'plain';
}

export function listStageLabels(
  items: readonly StageGearItem[],
  { selected, filtered }: StageFocus,
  areNamesShown: boolean,
): readonly StageLabel[] {
  const picked: ReadonlySet<StageObject> = new Set(selected === null ? filtered : [selected]);
  const named = new Set([...picked, ...NAMED_FIRST.filter(() => areNamesShown)]);
  return [...named].flatMap((stageObject) =>
    listItemsOf(items, [stageObject])
      .slice(0, 1)
      .map((item) => ({
        stageObject,
        text: item.label,
        channels: formatChannels(stageObject),
        tone: selectLabelTone(picked.has(stageObject), item.isInstalled),
        isPinned: stageObject === selected,
      })),
  );
}

export interface ChannelRow {
  readonly channel: string;
  readonly kind: ChannelKind;
  readonly itemId: string;
  readonly label: string;
  readonly model: string | null;
}

export function listChannelRows(items: readonly StageGearItem[]): readonly ChannelRow[] {
  return STAGE_CHANNELS.flatMap(({ channel, kind, source }) =>
    listItemsOf(items, [source])
      .slice(0, 1)
      .map((item) => ({ channel, kind, itemId: item.id, label: item.label, model: item.model })),
  );
}

export function findConsoleNote(
  items: readonly (StageGearItem & { readonly note: string | null })[],
): string | null {
  return listItemsOf(items, [CONSOLE])[0]?.note ?? null;
}

export function isCableItem(stageObject: StageObject | null): boolean {
  return findStageCable(stageObject) !== null;
}

export function formatItemDetail(item: StageGearItem): string {
  return [isCableItem(item.stageObject) ? '' : formatChannels(item.stageObject), item.model ?? '']
    .filter((part) => part.length > 0)
    .join(CHANNEL_SEPARATOR);
}

export interface ChannelSheet {
  readonly heading: string;
  readonly note: string | null;
  readonly rows: readonly ChannelRow[];
}

function formatChannelLine({ channel, label, model }: ChannelRow): string {
  return model === null
    ? `${channel}${CHANNEL_SEPARATOR}${label}`
    : `${channel}${CHANNEL_SEPARATOR}${label} (${model})`;
}

export function formatChannelSheet({ heading, note, rows }: ChannelSheet): string {
  const header = note === null ? [heading] : [heading, note];
  return [...header, '', ...rows.map(formatChannelLine)].join('\n');
}
