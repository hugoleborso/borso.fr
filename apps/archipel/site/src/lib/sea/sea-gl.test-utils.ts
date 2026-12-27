export type GlCall = readonly [name: string, ...args: readonly unknown[]];

export interface FakeGl {
  readonly calls: GlCall[];
  readonly context: object;
}

const CORNER_SLOT = 7;

export function makeFakeGl(answers: Readonly<Record<string, unknown>> = {}): FakeGl {
  const calls: GlCall[] = [];
  const made: Record<string, number> = {};
  const answer = (name: string, args: readonly unknown[]): unknown => {
    if (name in answers) return answers[name];
    if (name === 'getAttribLocation') return CORNER_SLOT;
    if (name === 'getUniformLocation') return `the ${String(args[1])}`;
    if (name === 'getProgramParameter') return true;
    if (!name.startsWith('create')) return undefined;
    made[name] = (made[name] ?? 0) + 1;
    return `${name} ${String(made[name])}`;
  };
  const context = new Proxy(
    {},
    {
      get: (_target, name) => {
        const key = String(name);
        const isConstant = key === key.toUpperCase();
        if (isConstant) return key;
        return (...args: readonly unknown[]) => {
          calls.push([key, ...args]);
          return answer(key, args);
        };
      },
    },
  );
  return { calls, context };
}

export function makeSeaCanvas(context: object | null): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  Object.defineProperties(canvas, {
    clientWidth: { value: 375, configurable: true },
    clientHeight: { value: 811, configurable: true },
    getContext: { value: () => context, writable: true },
  });
  return canvas;
}
