import type { NamedPages } from '@domain/markdown-page.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import {
  listPathsInTitles,
  projectStoredTitles,
  selectPageTitles,
  type StoredTitles,
} from './page-titles.core';
import { listPageHeads } from './page-titles.repository';

async function readStoredTitles(paths: readonly string[]): Promise<StoredTitles> {
  const titles = projectStoredTitles(await listPageHeads(paths));
  const asked = new Set(paths);
  const pathsLeft = listPathsInTitles(titles).filter((path) => !asked.has(path));
  addWideEventFields({
    'memory.titles_asked': paths.length + pathsLeft.length,
    'memory.titles_found': titles.size,
  });
  if (pathsLeft.length === 0) return titles;
  return new Map([...titles, ...projectStoredTitles(await listPageHeads(pathsLeft))]);
}

// @FollowsBlueprint service-read-model
export async function attachPageTitles<Item extends object>(
  items: readonly Item[],
  listPaths: (item: Item) => readonly string[],
): Promise<(Item & NamedPages)[]> {
  const paths = [...new Set(items.flatMap(listPaths))];
  if (paths.length === 0) return [...items];
  const titles = await readStoredTitles(paths);
  return items.map((item) => {
    const pageTitles = selectPageTitles(titles, listPaths(item));
    return Object.keys(pageTitles).length === 0 ? item : { ...item, pageTitles };
  });
}

export async function attachPageTitlesToOne<Item extends object>(
  item: Item,
  listPaths: (item: Item) => readonly string[],
): Promise<Item & NamedPages> {
  const [named] = await attachPageTitles([item], listPaths);
  return named ?? item;
}
