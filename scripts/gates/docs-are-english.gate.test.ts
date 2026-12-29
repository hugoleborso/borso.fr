import { describe, expect, it } from 'vitest';
import { listRefusalsOf, type Tree } from './in-memory-repository.adapter.ts';
import { gate } from './docs-are-english.gate.ts';

const FRENCH_SENTENCE =
  'La décision est de garder la PWA pour les propositions, et nous ne prenons pas de licence dans cette version.';
const QUOTED_FRENCH =
  'la carte est pour les propositions et nous ne les prenons pas dans cette version';
const ENGLISH_SENTENCE = `The card shows « ${QUOTED_FRENCH} », \`${QUOTED_FRENCH}\` and "${QUOTED_FRENCH}".\n> ${QUOTED_FRENCH}`;
const FRENCH_PROSE = `# ADR\n\n${Array.from({ length: 6 }, () => FRENCH_SENTENCE).join('\n')}\n`;
const ENGLISH_PROSE = `# ADR\n\n${Array.from({ length: 6 }, () => ENGLISH_SENTENCE).join('\n')}\n`;
const FRENCH_ADR = 'docs/adr/2099-01-01T0000-a-record.md';
const FRENCH_SPEC = 'docs/features/talos/a-feature/spec/spec.md';

function countRefusals(tree: Tree, onMain: readonly string[] = []): number {
  const elsewhere = { 'docs/adr/2098-01-01T0000-b.md': ENGLISH_PROSE };
  return listRefusalsOf(gate, { tree: { ...elsewhere, ...tree }, onMain }).length;
}

describe('docs-are-english', () => {
  it('refuses a French ADR that main does not hold', () => {
    expect(countRefusals({ [FRENCH_ADR]: FRENCH_PROSE })).toBe(1);
  });

  it('refuses a French spec in a nested folder of the spec', () => {
    const nested = 'docs/features/talos/a-feature/spec/mockups/notes.md';

    expect(countRefusals({ [nested]: FRENCH_PROSE })).toBe(1);
  });

  it('passes an English ADR that quotes French product strings', () => {
    expect(countRefusals({ [FRENCH_ADR]: ENGLISH_PROSE })).toBe(0);
  });

  it('passes French inside a code fence', () => {
    expect(countRefusals({ [FRENCH_ADR]: `\`\`\`\n${FRENCH_PROSE}\`\`\`\n` })).toBe(0);
  });

  it('passes a French spec already on main', () => {
    expect(countRefusals({ [FRENCH_SPEC]: FRENCH_PROSE }, [FRENCH_SPEC])).toBe(0);
  });

  it('ignores a French file outside ADRs, specs and plans', () => {
    expect(countRefusals({ 'docs/features/talos/a-feature/kaizen.md': FRENCH_PROSE })).toBe(0);
  });

  it('reads the staged copy, not the working tree', () => {
    const tree = { [FRENCH_ADR]: ENGLISH_PROSE };

    expect(listRefusalsOf(gate, { tree, staged: { [FRENCH_ADR]: FRENCH_PROSE } })).toHaveLength(1);
  });
});
