import type { StageCableObject, StageObject } from '@domain/stage-plot.core';

export const CONSOLE: StageObject = 'console';

export type CableKind = 'xlr' | 'jack' | 'power';

export interface StageCable {
  readonly object: StageCableObject;
  readonly kind: CableKind;
  readonly from: StageObject;
  readonly to: StageObject;
  readonly channel: string | null;
  readonly isTaped: boolean;
}

function wireInput(
  channel: string,
  object: StageCableObject,
  from: StageObject,
  kind: CableKind = 'xlr',
  isTaped = true,
): StageCable {
  return { object, kind, from, to: 'console', channel, isTaped };
}

function wireMonitor(channel: string, object: StageCableObject, monitor: StageObject): StageCable {
  return { object, kind: 'xlr', from: 'console', to: monitor, channel, isTaped: true };
}

function wireUnpatched(
  object: StageCableObject,
  kind: CableKind,
  from: StageObject,
  destination: StageObject,
): StageCable {
  return { object, kind, from, to: destination, channel: null, isTaped: false };
}

export const STAGE_CABLES: readonly StageCable[] = [
  wireInput('1', 'cable-1', 'guitar-amp-mic'),
  wireInput('2', 'cable-2', 'guitar-voice-mic'),
  wireInput('3', 'cable-3', 'lead-voice-mic'),
  wireInput('4', 'cable-4', 'drums-voice-mic'),
  wireInput('6', 'cable-6', 'kick-mic'),
  wireInput('7', 'cable-7', 'snare-mic'),
  wireInput('8', 'cable-8', 'bass-di', 'xlr', false),
  wireInput('11', 'cable-11', 'bass-voice-mic'),
  wireInput('12', 'cable-12', 'piano-voice-mic'),
  wireInput('A1', 'cable-a1', 'keyboard', 'jack'),
  wireInput('A2', 'cable-a2', 'keyboard', 'jack'),
  wireInput('A4', 'cable-a4', 'guitar-receiver', 'jack', false),
  wireMonitor('M1', 'cable-m1', 'centre-monitor'),
  wireMonitor('M2', 'cable-m2', 'right-monitor'),
  wireUnpatched('cable-pedal-to-amp', 'jack', 'guitar-pedal', 'guitar-amp'),
  wireUnpatched('cable-receiver-to-di', 'jack', 'bass-receiver', 'bass-di'),
  wireUnpatched('cable-guitar-power', 'power', 'left-wall-socket', 'guitar-power-strip'),
  wireUnpatched('cable-right-power', 'power', 'right-wall-socket', 'right-power-strip'),
  wireUnpatched('cable-keyboard-power', 'power', 'right-power-strip', 'keyboard'),
];

interface StageSupport {
  readonly support: StageObject;
  readonly held: StageObject;
}

const STAGE_SUPPORTS: readonly StageSupport[] = [
  { support: 'guitar-voice-mic-stand', held: 'guitar-voice-mic' },
  { support: 'lead-voice-mic-stand', held: 'lead-voice-mic' },
  { support: 'bass-voice-mic-stand', held: 'bass-voice-mic' },
  { support: 'drums-voice-mic-stand', held: 'drums-voice-mic' },
  { support: 'piano-voice-mic-stand', held: 'piano-voice-mic' },
  { support: 'guitar-amp-mic-stand', held: 'guitar-amp-mic' },
  { support: 'kick-mic-stand', held: 'kick-mic' },
  { support: 'snare-mic-stand', held: 'snare-mic' },
  { support: 'guitar-stand', held: 'guitar' },
  { support: 'bass-stand', held: 'bass' },
  { support: 'keyboard-stand', held: 'keyboard' },
  { support: 'sustain-pedal', held: 'keyboard' },
];

const CABLE_TAPE: StageObject = 'cable-tape';

export function findStageCable(stageObject: StageObject | null): StageCable | null {
  return STAGE_CABLES.find((cable) => cable.object === stageObject) ?? null;
}

function listCablesPluggedInto(stageObject: StageObject | null): readonly StageCable[] {
  return STAGE_CABLES.filter((cable) => cable.from === stageObject || cable.to === stageObject);
}

// @FollowsBlueprint core-decision
export function listLitCables(stageObject: StageObject): readonly StageObject[] {
  const cable = findStageCable(stageObject);
  if (cable !== null) return [cable.object];
  const lit =
    stageObject === CABLE_TAPE
      ? STAGE_CABLES.filter((taped) => taped.isTaped)
      : listCablesPluggedInto(stageObject);
  return lit.map((pluggedCable) => pluggedCable.object);
}

export function listConnectedObjects(stageObject: StageObject | null): readonly StageObject[] {
  const cable = findStageCable(stageObject);
  if (cable !== null) return [cable.from, cable.to];
  const supports = STAGE_SUPPORTS.flatMap(({ support, held }) => {
    if (support === stageObject) return [held];
    return held === stageObject ? [support] : [];
  });
  return [...listCablesPluggedInto(stageObject).map((plugged) => plugged.object), ...supports];
}

export function listStageChannels(stageObject: StageObject | null): readonly string[] {
  return STAGE_CABLES.flatMap(({ object, from, to, channel }) => {
    const isCarrying =
      [object, from, to].some((end) => end === stageObject) && stageObject !== CONSOLE;
    return isCarrying && channel !== null ? [channel] : [];
  });
}

export type ChannelKind = 'input' | 'aux' | 'output';

export interface StageChannel {
  readonly channel: string;
  readonly kind: ChannelKind;
  readonly source: StageObject;
}

export function selectChannelKind(channel: string): ChannelKind {
  if (channel.startsWith('M')) return 'output';
  return channel.startsWith('A') ? 'aux' : 'input';
}

export const STAGE_CHANNELS: readonly StageChannel[] = STAGE_CABLES.flatMap(
  ({ channel, from, to }) => {
    if (channel === null) return [];
    const source = from === CONSOLE ? to : from;
    return [{ channel, kind: selectChannelKind(channel), source }];
  },
);
