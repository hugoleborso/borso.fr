// @FollowsBlueprint utils-pure-module
export const SKILL_CHARACTER_LIMIT = 5000;
export const VENDORED_SKILL_MARKER = 'PROVENANCE.md';

export interface SkillDocument {
  readonly path: string;
  readonly text: string;
  readonly siblingNames: readonly string[];
}

export interface OversizedSkill {
  readonly path: string;
  readonly characters: number;
}

export function countCharacters(text: string): number {
  return [...text].length;
}

export function selectOversizedSkills(
  documents: readonly SkillDocument[],
): readonly OversizedSkill[] {
  return documents
    .filter(({ siblingNames }) => !siblingNames.includes(VENDORED_SKILL_MARKER))
    .map(({ path, text }) => ({ path, characters: countCharacters(text) }))
    .filter(({ characters }) => characters > SKILL_CHARACTER_LIMIT);
}

export function describeOversizedSkill({ path, characters }: OversizedSkill): string {
  return (
    `${path} holds ${String(characters)} characters, ` +
    `${String(characters - SKILL_CHARACTER_LIMIT)} over the limit of ${String(SKILL_CHARACTER_LIMIT)}.`
  );
}

export const SHRINKING_ADVICE =
  'Shrink a skill one of three ways. Say the goal and the done condition in place of the steps. ' +
  'Move a procedure into a script whose output speaks, and name the command. ' +
  "Let a gate's message carry a rule, and delete the rule here. " +
  'Text moved into a sibling file is not shorter.';
