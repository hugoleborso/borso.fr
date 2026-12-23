import type { NamedPages } from '@domain/markdown-page.core';
import { readContentFile } from '../content/content.service';
import { parseTopics, type Topics } from './topics.core';
import { attachPageTitlesToOne } from '../memory/memory-pwa.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const TOPICS_PATH = 'etat/sujets.json';

// @FollowsBlueprint service-read-model
export async function readTopics(): Promise<Topics & NamedPages> {
  const stored = await readContentFile(TOPICS_PATH);
  addWideEventFields({ 'topics.is_stored': stored !== null });
  return await attachPageTitlesToOne(parseTopics(stored));
}
