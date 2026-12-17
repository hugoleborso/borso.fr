export const FIXED_STAGE_OBJECTS = [
  'left-wall-socket',
  'right-wall-socket',
  'stage-lights',
] as const;

export const STAGE_OBJECTS = [
  ...FIXED_STAGE_OBJECTS,
  'guitar-voice-mic',
  'guitar-voice-mic-stand',
  'lead-voice-mic',
  'lead-voice-mic-stand',
  'bass-voice-mic',
  'bass-voice-mic-stand',
  'drums-voice-mic',
  'drums-voice-mic-stand',
  'piano-voice-mic',
  'piano-voice-mic-stand',
  'guitar-amp-mic',
  'guitar-amp-mic-stand',
  'kick-mic',
  'kick-mic-stand',
  'snare-mic',
  'snare-mic-stand',
  'guitar-amp',
  'guitar-pedal',
  'guitar-receiver',
  'bass-receiver',
  'guitar',
  'guitar-stand',
  'bass',
  'bass-stand',
  'bass-di',
  'keyboard',
  'sustain-pedal',
  'keyboard-stand',
  'kick-drum',
  'snare-drum',
  'toms',
  'cymbals',
  'drum-stool',
  'drum-rug',
  'centre-monitor',
  'right-monitor',
  'left-speaker',
  'right-speaker',
  'console',
  'splitter-box',
  'guitar-music-stand',
  'centre-music-stand',
  'guitar-power-strip',
  'right-power-strip',
  'centre-power-strip',
  'cable-tape',
  'cable-1',
  'cable-4',
  'cable-6',
  'cable-7',
  'cable-2',
  'cable-3',
  'cable-11',
  'cable-m1',
  'cable-m2',
  'cable-12',
  'cable-a1',
  'cable-a2',
  'cable-receiver-to-di',
  'cable-8',
  'cable-a4',
  'cable-pedal-to-amp',
  'cable-guitar-power',
  'cable-right-power',
  'cable-keyboard-power',
] as const;

export type StageObject = (typeof STAGE_OBJECTS)[number];

export type StageCableObject = Exclude<Extract<StageObject, `cable-${string}`>, 'cable-tape'>;

export interface GearPlacement {
  readonly isInstalled: boolean;
  readonly stageObject: StageObject | null;
  readonly model: string | null;
  readonly placement: string | null;
  readonly note: string | null;
}

export const UNPLACED_GEAR: GearPlacement = {
  isInstalled: false,
  stageObject: null,
  model: null,
  placement: null,
  note: null,
};

const FIXED_OBJECTS: ReadonlySet<StageObject | null> = new Set(FIXED_STAGE_OBJECTS);

// @FollowsBlueprint core-decision
export function isFixedStageObject(stageObject: StageObject | null): boolean {
  return FIXED_OBJECTS.has(stageObject);
}

export function isStageObject(name: string): name is StageObject {
  return STAGE_OBJECTS.some((stageObject) => stageObject === name);
}
