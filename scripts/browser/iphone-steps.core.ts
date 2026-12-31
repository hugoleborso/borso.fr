import type { ScreenPoint } from './iphone-gestures.core.ts';

const ORIENTATIONS = ['portrait', 'landscape'] as const;
const TEXT_VERBS = ['open', 'install', 'tap', 'press', 'type', 'eval'] as const;
const SHOT_NAME = /^[\w-]+$/u;
const POINT = String.raw`(\d{1,2}),(\d{1,2})`;
const DRAG = new RegExp(String.raw`^${POINT} ${POINT}(?: ([\w-]+))?$`, 'u');
const PINCH = new RegExp(String.raw`^(\d+(?:\.\d+)?)(?: ${POINT})?$`, 'u');
const ABOVE_THE_KEYBOARD = { x: 50, y: 35 } as const;

export const BRING_IN_SIGHT_SCRIPT = `((element) => {
  const isInSight = () => {
    const box = element.getBoundingClientRect();
    const middle = box.top + box.height / 2;
    return middle > 0 && middle < visualViewport.height;
  };
  if (!isInSight()) element.scrollIntoView({ block: 'center' });
  return isInSight();
})`;

type Orientation = (typeof ORIENTATIONS)[number];
type TextVerb = (typeof TEXT_VERBS)[number];

export type IphoneStep =
  | {
      readonly verb: TextVerb | 'shot';
      readonly argument: string;
    }
  | { readonly verb: 'rotate'; readonly orientation: Orientation }
  | { readonly verb: 'pause' | 'leave'; readonly milliseconds: number }
  | { readonly verb: 'pinch'; readonly scale: number; readonly center: ScreenPoint }
  | {
      readonly verb: 'drag';
      readonly from: ScreenPoint;
      readonly to: ScreenPoint;
      readonly heldShot: string | undefined;
    };

function readPoint(match: RegExpExecArray, position: number): ScreenPoint {
  return { x: Number(match[position]), y: Number(match[position + 1]) };
}

function parseDrag(argument: string): IphoneStep | undefined {
  const match = DRAG.exec(argument);
  if (match === null) return undefined;
  return { verb: 'drag', from: readPoint(match, 1), to: readPoint(match, 3), heldShot: match[5] };
}

function parsePinch(argument: string): IphoneStep | undefined {
  const match = PINCH.exec(argument);
  if (match === null) return undefined;
  const scale = Number(match[1]);
  const center = match[2] === undefined ? ABOVE_THE_KEYBOARD : readPoint(match, 2);
  return scale > 0 ? { verb: 'pinch', scale, center } : undefined;
}

const GESTURES: Readonly<Record<string, (argument: string) => IphoneStep | undefined>> = {
  drag: parseDrag,
  pinch: parsePinch,
};

function parseStep(line: string): IphoneStep {
  const verb = line.replace(/\s.*/u, '');
  const argument = line.slice(verb.length).trim();
  const textVerb = TEXT_VERBS.find((known) => known === verb);
  if (argument !== '' && textVerb !== undefined) return { verb: textVerb, argument };
  if (verb === 'shot' && SHOT_NAME.test(argument)) return { verb, argument };
  const orientation = ORIENTATIONS.find((known) => known === argument);
  if (verb === 'rotate' && orientation !== undefined) return { verb, orientation };
  const gesture = GESTURES[verb]?.(argument);
  if (gesture !== undefined) return gesture;
  if ((verb === 'pause' || verb === 'leave') && /^\d+$/u.test(argument))
    return { verb, milliseconds: Number(argument) };
  throw new Error(`cannot read the step: ${line}`);
}

export function parseSteps(script: string): readonly IphoneStep[] {
  const steps = script
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'))
    .map(parseStep);
  const verbs = steps.map((step) => step.verb);
  const installIndex = verbs.indexOf('install');
  if (installIndex !== -1 && verbs.includes('open', installIndex))
    throw new Error('install closes Safari, so every open comes before it');
  return steps;
}

export function readField(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null ? Reflect.get(value, key) : undefined;
}
