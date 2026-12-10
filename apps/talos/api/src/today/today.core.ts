import { splitFrontMatter } from '@domain/front-matter.core';
import { readSection } from '@domain/markdown-page.core';

export interface Brief {
  readonly date: string;
  readonly markdown: string;
}

const BRIEF_HEADING = 'Brief envoyé';

// @FollowsBlueprint core-parse-untrusted
export function readBrief(date: string, journal: string): Brief | null {
  const markdown = readSection(splitFrontMatter(journal).body, BRIEF_HEADING);
  return markdown === null ? null : { date, markdown };
}

export function buildJournalPath(date: string): string {
  return `journal/${date}.md`;
}
