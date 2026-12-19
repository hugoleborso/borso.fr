#!/usr/bin/env tsx

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  describeOversizedSkill,
  selectOversizedSkills,
  SHRINKING_ADVICE,
  SKILL_CHARACTER_LIMIT,
  type SkillDocument,
} from './skill-size.core';

const SKILLS_DIRECTORY = join('.claude', 'skills');
const SKILL_FILE = 'SKILL.md';
const PREFIX = '[check-skill-size]';

if (process.argv.includes('--help')) {
  process.stdout.write(
    [
      'usage: pnpm exec tsx scripts/docs/check-skill-size.ts',
      '',
      `Refuses a ${SKILLS_DIRECTORY}/<name>/${SKILL_FILE} over ${String(SKILL_CHARACTER_LIMIT)} characters, counted as wc -m counts them.`,
      'A folder that holds PROVENANCE.md is a vendored skill and is not read.',
      '',
    ].join('\n'),
  );
  process.exit(0);
}

function readSkillDocuments(): readonly SkillDocument[] {
  return readdirSync(SKILLS_DIRECTORY, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(SKILLS_DIRECTORY, entry.name))
    .filter((folder) => existsSync(join(folder, SKILL_FILE)))
    .map((folder) => ({
      path: join(folder, SKILL_FILE),
      text: readFileSync(join(folder, SKILL_FILE), 'utf8'),
      siblingNames: readdirSync(folder),
    }));
}

const oversized = selectOversizedSkills(readSkillDocuments());

for (const skill of oversized) {
  process.stderr.write(`${PREFIX} ${describeOversizedSkill(skill)}\n`);
}
if (oversized.length > 0) {
  process.stderr.write(`${PREFIX} ${SHRINKING_ADVICE}\n`);
  process.exit(1);
}
