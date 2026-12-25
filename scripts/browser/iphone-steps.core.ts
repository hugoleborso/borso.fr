const ORIENTATIONS = ['portrait', 'landscape'] as const;
const SHOT_NAME = /^[\w-]+$/u;

type Orientation = (typeof ORIENTATIONS)[number];

export type IphoneStep =
  | { readonly verb: 'open' | 'tap' | 'type' | 'eval' | 'shot'; readonly argument: string }
  | { readonly verb: 'rotate'; readonly orientation: Orientation }
  | { readonly verb: 'pause'; readonly milliseconds: number };

function isTextVerb(verb: string): verb is 'open' | 'tap' | 'type' | 'eval' {
  return ['open', 'tap', 'type', 'eval'].includes(verb);
}

function parseStep(line: string): IphoneStep {
  const space = line.search(/\s/u);
  const verb = space === -1 ? line : line.slice(0, space);
  const argument = space === -1 ? '' : line.slice(space).trim();
  if (argument !== '' && isTextVerb(verb)) return { verb, argument };
  if (verb === 'shot' && SHOT_NAME.test(argument)) return { verb, argument };
  const orientation = ORIENTATIONS.find((known) => known === argument);
  if (verb === 'rotate' && orientation !== undefined) return { verb, orientation };
  if (verb === 'pause' && /^\d+$/u.test(argument)) return { verb, milliseconds: Number(argument) };
  throw new Error(`cannot read the step: ${line}`);
}

export function parseSteps(script: string): readonly IphoneStep[] {
  return script
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'))
    .map(parseStep);
}

export function readField(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null ? Reflect.get(value, key) : undefined;
}
