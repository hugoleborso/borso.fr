export const SKILL_SLUG_PREFIX = 'talos/skills/';

const HEADING_MARKS = /^#+\s*/;
const LINE_BREAK = '\n';

export interface SkillSummary {
  readonly name: string;
  readonly description: string;
}

function selectFirstFilledLine(content: string): string {
  return content.split(LINE_BREAK).find((line) => line.trim() !== '') ?? '';
}

// @FollowsBlueprint core-projection
export function describeSkill(slug: string, content: string): SkillSummary {
  return {
    name: slug.slice(SKILL_SLUG_PREFIX.length),
    description: selectFirstFilledLine(content).replace(HEADING_MARKS, '').trim(),
  };
}
