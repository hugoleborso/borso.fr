import { listWikilinkTargets, type NamedPages } from '@domain/markdown-page.core';
import type { SearchHit } from '@domain/search.core';
import { attachPageTitles, searchMemoryForReading } from '../memory/memory-pwa.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const MAXIMUM_SEARCH_HITS = 20;

// @FollowsBlueprint service-read-model
export async function searchPages(query: string): Promise<(SearchHit & NamedPages)[]> {
  if (query.trim() === '') return [];
  const hits = await searchMemoryForReading(query.trim(), MAXIMUM_SEARCH_HITS);
  addWideEventFields({ 'search.query_length': query.length, 'search.hits': hits.length });
  const named = await attachPageTitles(
    hits.map((hit) => ({ path: hit.slug, title: hit.title, excerpt: hit.excerpt })),
    (hit) => [hit.path, ...listWikilinkTargets(hit.excerpt)],
  );
  return named.map((hit) => ({ ...hit, title: hit.pageTitles?.[hit.path] ?? hit.title }));
}
