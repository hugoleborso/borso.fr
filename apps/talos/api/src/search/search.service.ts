import type { SearchHit } from '@domain/search.core';
import { searchMemory } from '../memory/memory-pwa.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const MAXIMUM_SEARCH_HITS = 20;

// @FollowsBlueprint service-read-model
export async function searchPages(query: string): Promise<SearchHit[]> {
  if (query.trim() === '') return [];
  const hits = await searchMemory(query.trim(), MAXIMUM_SEARCH_HITS);
  addWideEventFields({ 'search.query_length': query.length, 'search.hits': hits.length });
  return hits.map((hit) => ({ path: hit.slug, title: hit.title, excerpt: hit.excerpt }));
}
