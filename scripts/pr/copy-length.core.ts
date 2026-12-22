// @FollowsBlueprint utils-pure-module
export const LONGEST_COPY = 80;

export interface LongByDesign {
  readonly app: string;
  readonly keyPrefix: string;
  readonly because: string;
}

export interface Catalogue {
  readonly [key: string]: string | Catalogue;
}

export interface CatalogueChange {
  readonly path: string;
  readonly before: Catalogue;
  readonly after: Catalogue;
}

export interface LongCopy {
  readonly path: string;
  readonly key: string;
  readonly length: number;
}

export const LONG_BY_DESIGN: readonly LongByDesign[] = [
  { app: 'last-loop-lepin', keyPrefix: 'waiver.', because: 'the legal text a runner signs' },
  { app: 'last-loop-lepin', keyPrefix: 'privacy.', because: 'the privacy notice the law asks for' },
  { app: 'borsouvertures', keyPrefix: 'credits.', because: 'licence attributions' },
  {
    app: 'pragma',
    keyPrefix: 'bars.outreachDefaultTemplate',
    because: 'a message sent to a bar, not a label',
  },
  {
    app: 'pragma',
    keyPrefix: 'sketch.drag.instructions',
    because: 'read by a screen reader, never drawn',
  },
  { app: 'talos', keyPrefix: 'scan.prompt', because: 'a prompt pasted to an agent' },
];

const NESTED_TRANSLATION = /\$t\([^)]*\)/gu;
const PLACEHOLDER = /\{\{[^}]*\}\}/gu;

function listTexts(catalogue: Catalogue): [string, string][] {
  return Object.entries(catalogue).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[key, value]]
      : listTexts(value).map(([child, text]): [string, string] => [`${key}.${child}`, text]),
  );
}

export function measureCopy(text: string): number {
  return text.replaceAll(NESTED_TRANSLATION, '').replaceAll(PLACEHOLDER, '').trim().length;
}

export function selectLongCopy(
  change: CatalogueChange,
  longByDesign: readonly LongByDesign[],
): LongCopy[] {
  const prefixes = longByDesign.filter(({ app }) => change.path.startsWith(`apps/${app}/`));
  const before = new Map(listTexts(change.before));
  return listTexts(change.after)
    .filter(([key, text]) => before.get(key) !== text)
    .filter(([key]) => !prefixes.some(({ keyPrefix }) => key.startsWith(keyPrefix)))
    .map(([key, text]) => ({ path: change.path, key, length: measureCopy(text) }))
    .filter(({ length }) => length > LONGEST_COPY);
}

export function describeLongCopy(long: readonly LongCopy[]): string {
  const lines = long.map(({ path, key, length }) => `  ${path} › ${key}: ${length} characters`);
  return `[copy-length] This change writes text longer than ${LONGEST_COPY} characters:
${lines.join('\n')}
No screen carries long or unnecessary text (docs/standards/05-frontend-architecture.md, *Product invariants*).
Delete the sentence if the screen works without it, else say it shorter. A legal text or a message
that no screen draws goes in LONG_BY_DESIGN in scripts/pr/copy-length.core.ts, with its reason.`;
}
