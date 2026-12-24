import type { NamedPages } from '@domain/markdown-page.core';
import { readContentFile } from '../content/content.service';
import { type Freshness, parseFreshness } from './freshness.core';
import { attachPageTitlesToOne } from '../memory/memory-pwa.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const FRESHNESS_PATH = 'etat/fraicheur.json';

// @FollowsBlueprint service-read-model
export async function readFreshness(): Promise<Freshness & NamedPages> {
  const stored = await readContentFile(FRESHNESS_PATH);
  addWideEventFields({ 'freshness.is_stored': stored !== null });
  return await attachPageTitlesToOne(parseFreshness(stored));
}
