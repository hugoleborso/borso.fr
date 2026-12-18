import type { StageObject } from '@domain/stage-plot.core';
import type { ParseKeys } from 'i18next';
import { STAGE_CHANNELS, type StageChannel } from '../../lib/stage-wiring.core';
import { CHANNEL_LABEL_KEY, CHANNEL_SEPARATOR } from './gear-stage.core';

export const NO_CHANNEL_CHOICE = 'none';

export interface ChannelChoice {
  readonly source: StageObject;
  readonly channels: string;
  readonly sourceNameKey: ParseKeys;
}

const CHANNEL_SOURCE_NAME_KEY: ReadonlyMap<StageObject, ParseKeys> = new Map([
  ['guitar-amp-mic', 'gear.channelField.sources.guitarAmpMic'],
  ['guitar-voice-mic', 'gear.channelField.sources.guitarVoiceMic'],
  ['lead-voice-mic', 'gear.channelField.sources.leadVoiceMic'],
  ['drums-voice-mic', 'gear.channelField.sources.drumsVoiceMic'],
  ['kick-mic', 'gear.channelField.sources.kickMic'],
  ['snare-mic', 'gear.channelField.sources.snareMic'],
  ['bass-di', 'gear.channelField.sources.bassDi'],
  ['bass-voice-mic', 'gear.channelField.sources.bassVoiceMic'],
  ['piano-voice-mic', 'gear.channelField.sources.pianoVoiceMic'],
  ['keyboard', 'gear.channelField.sources.keyboard'],
  ['guitar-receiver', 'gear.channelField.sources.guitarReceiver'],
  ['centre-monitor', 'gear.channelField.sources.centreMonitor'],
  ['right-monitor', 'gear.channelField.sources.rightMonitor'],
]);

// @FollowsBlueprint core-label-key
export function selectChannelSourceNameKey({ kind, source }: StageChannel): ParseKeys {
  return CHANNEL_SOURCE_NAME_KEY.get(source) ?? CHANNEL_LABEL_KEY[kind];
}

function isFirstLineOfItsSource(stageChannel: StageChannel, index: number): boolean {
  return STAGE_CHANNELS.findIndex(({ source }) => source === stageChannel.source) === index;
}

function joinChannelsOf(source: StageObject): string {
  return STAGE_CHANNELS.filter((stageChannel) => stageChannel.source === source)
    .map(({ channel }) => channel)
    .join(CHANNEL_SEPARATOR);
}

// @FollowsBlueprint core-view-projection
export function listChannelChoices(
  items: readonly { readonly stageObject: StageObject | null }[],
  ownStageObject: StageObject | null,
): readonly ChannelChoice[] {
  const held = new Set(items.map((item) => item.stageObject));
  return STAGE_CHANNELS.filter(isFirstLineOfItsSource)
    .filter(({ source }) => source === ownStageObject || !held.has(source))
    .map((stageChannel) => ({
      source: stageChannel.source,
      channels: joinChannelsOf(stageChannel.source),
      sourceNameKey: selectChannelSourceNameKey(stageChannel),
    }));
}

// @FollowsBlueprint core-decision
export function selectChannelChoice(stageObject: StageObject | null): string {
  return STAGE_CHANNELS.find(({ source }) => source === stageObject)?.source ?? NO_CHANNEL_CHOICE;
}

export function readChannelChoice(
  choice: string,
  previous: StageObject | null,
): StageObject | null {
  if (choice === selectChannelChoice(previous)) return previous;
  return STAGE_CHANNELS.find(({ source }) => source === choice)?.source ?? null;
}

export function selectStageObjectChange(
  previous: StageObject | null,
  next: StageObject | null,
): { readonly stageObject?: StageObject | null } {
  return previous === next ? {} : { stageObject: next };
}

// @FollowsBlueprint core-view-projection
export function formatChannelOption(channels: string, sourceName: string): string {
  return `${channels}${CHANNEL_SEPARATOR}${sourceName}`;
}
