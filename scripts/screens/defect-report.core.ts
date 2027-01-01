// @FollowsBlueprint utils-pure-module
import type { Condition, ScreenData } from './screen-walk.types';

export interface FoundDefect {
  readonly kind: string;
  readonly element: string;
  readonly measure: string;
  readonly by?: string;
  readonly screen: string;
  readonly size: string;
  readonly data: ScreenData;
  readonly condition: Condition;
}

const DATA_WORDS: Readonly<Record<ScreenData, string>> = {
  usual: 'usual data',
  extreme: 'extreme data',
  none: 'no data',
};

type Described = Pick<FoundDefect, 'kind' | 'element' | 'measure'>;

export function describeExchanges(
  kept: ReadonlySet<string>,
  isLive: boolean,
): readonly Described[] {
  if (isLive && kept.size === 0)
    return [
      {
        kind: 'keeps no exchange',
        element: 'the page',
        measure: 'while its walk marks the screen isLive',
      },
    ];
  if (isLive) return [];
  return [...kept].map((element) => ({
    kind: 'keeps an exchange',
    element,
    measure: 'while nobody touches the screen, which its walk does not mark isLive',
  }));
}

function describeOthers(found: readonly FoundDefect[], first: FoundDefect): string {
  const facets = [
    ['sizes', new Set(found.map(({ size }) => size))],
    ['data', new Set(found.map(({ data }) => data))],
    ['conditions', new Set(found.map(({ condition }) => condition))],
  ] as const;
  const others = facets
    .map(([name, values]) => ({
      name,
      rest: [...values].filter(
        (value) => ![first.size, first.data, first.condition].includes(value),
      ),
    }))
    .filter(({ rest }) => rest.length > 0)
    .map(({ rest }) => rest.join(', '));
  const screens = new Set(found.map(({ screen }) => screen)).size - 1;
  if (screens > 0) others.push(`${String(screens)} more ${screens === 1 ? 'screen' : 'screens'}`);
  return others.length === 0 ? '' : `\n    also ${others.join(' | ')}`;
}

function describeGroup(found: readonly FoundDefect[], first: FoundDefect): string {
  const { kind, element, measure, by, screen, size, data, condition } = first;
  const others = new Set(found.map((defect) => defect.element)).size - 1;
  const more = others === 0 ? '' : ` and ${String(others)} more`;
  const cause = by === undefined ? '' : `, by ${by}`;
  const when = condition === 'plain' ? '' : `, ${condition}`;
  return `${kind}: ${element}${more}, ${measure}${cause}\n    ${screen} at ${size}, ${DATA_WORDS[data]}${when}${describeOthers(found, first)}`;
}

export function describeDefects(found: readonly FoundDefect[]): readonly string[] {
  const groups = Map.groupBy(found, ({ kind, element, by }) => `${kind} ${by ?? element}`);
  return [...groups.values()].flatMap((group) =>
    group.slice(0, 1).map((first) => describeGroup(group, first)),
  );
}
