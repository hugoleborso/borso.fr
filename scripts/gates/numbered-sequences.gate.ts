import { declareUnreadable, defineGate, HOLDS, refuseAs, type Subject } from './runner.core.ts';

const IDENTIFIER = /^(\d{4}-\d{2}-\d{2}T\d{4}|\d+)[-_]/u;

const SEQUENCES = [
  { files: /^apps\/[^/]+\/api\/src\/database\/migrations\/[^/]+\.sql$/u, kind: 'migration' },
  { files: /^docs\/adr\/(?!README|template)[^/]+\.md$/u, kind: 'architecture decision record' },
];

interface NumberedFile extends Subject {
  readonly kind: string;
  readonly position: string | null;
}

interface Claim extends NumberedFile {
  readonly claimants: readonly NumberedFile[];
}

function readPosition(path: string): string | null {
  const nameStart = path.lastIndexOf('/') + 1;
  const identifier = IDENTIFIER.exec(path.slice(nameStart))?.[1];
  return identifier === undefined ? null : `${path.slice(0, nameStart)}${identifier}`;
}

export const gate = defineGate<Claim>({
  judgedOn: 'tree',
  scope: /^. (?:apps\/[^/]+\/api\/src\/database\/migrations\/|docs\/adr\/)/u,
  subjects: ({ list }) => {
    const files = SEQUENCES.flatMap(({ files: pattern, kind }) =>
      list(pattern).map((at) => ({ at, kind, position: readPosition(at) })),
    );
    const claims = Map.groupBy(files, ({ position }) => position);
    return files.map((file) => ({ ...file, claimants: claims.get(file.position) ?? [] }));
  },
  judge: ({ kind, position, claimants }) => {
    if (position === null) return declareUnreadable(`no number orders this ${kind}`);
    if (claimants.length < 2) return HOLDS;
    const number = position.slice(position.lastIndexOf('/') + 1);
    return refuseAs(
      `${number} is claimed by more than one ${kind}: ${claimants.map(({ at }) => at).join(', ')}`,
    );
  },
  advice:
    'In these folders the number is the order, so two files sharing one order nothing. Renumber the one that landed second. A migration is safe to renumber while it only ran against a preview, because the runner rewrites CREATE TABLE, CREATE INDEX and ADD COLUMN to IF NOT EXISTS. A new ADR is named after the UTC minute it was written (date -u +%Y-%m-%dT%H%M), so move the second to the next minute, before it is merged. See docs/dantotsus/an-adr-number-goes-to-whoever-writes-it-first.md.',
});
