const ORIENTATIONS = ['portrait', 'landscape'] as const;
const TEXT_VERBS = ['open', 'install', 'tap', 'press', 'type', 'eval'] as const;
const SHOT_NAME = /^[\w-]+$/u;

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
  | { readonly verb: 'pause'; readonly milliseconds: number };

function parseStep(line: string): IphoneStep {
  const verb = line.replace(/\s.*/u, '');
  const argument = line.slice(verb.length).trim();
  const textVerb = TEXT_VERBS.find((known) => known === verb);
  if (argument !== '' && textVerb !== undefined) return { verb: textVerb, argument };
  if (verb === 'shot' && SHOT_NAME.test(argument)) return { verb, argument };
  const orientation = ORIENTATIONS.find((known) => known === argument);
  if (verb === 'rotate' && orientation !== undefined) return { verb, orientation };
  if (verb === 'pause' && /^\d+$/u.test(argument)) return { verb, milliseconds: Number(argument) };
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
