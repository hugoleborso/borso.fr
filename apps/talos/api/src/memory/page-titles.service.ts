import type { NamedPages } from '@domain/markdown-page.core';
import { reportUnhandledError } from '../helpers/observability/error-reporting.adapter';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import {
  listPathsInTexts,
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
  const titlesLeft = projectStoredTitles(await listPageHeads(pathsLeft));
  addWideEventFields({
    'memory.titles_asked': paths.length + pathsLeft.length,
    'memory.titles_found': titles.size + titlesLeft.size,
  });
  return new Map([...titles, ...titlesLeft]);
}

async function readTitlesUnlessTheReadFails(paths: readonly string[]): Promise<StoredTitles> {
  try {
    return await readStoredTitles(paths);
  } catch (error) {
    addWideEventFields({ 'memory.is_titles_read_failed': true });
    await reportUnhandledError(error);
    return new Map();
  }
}

function listNoOtherPath(): readonly string[] {
  return [];
}

// @FollowsBlueprint service-read-model
export async function attachPageTitles<Item extends object>(
  items: readonly Item[],
  listOtherPaths: (item: Item) => readonly string[] = listNoOtherPath,
): Promise<(Item & NamedPages)[]> {
  const pathsByItem = items.map((item) => [...listPathsInTexts(item), ...listOtherPaths(item)]);
  const paths = [...new Set(pathsByItem.flat())];
  if (paths.length === 0) return [...items];
  const titles = await readTitlesUnlessTheReadFails(paths);
  return items.map((item, index) => {
    const pageTitles = selectPageTitles(titles, pathsByItem[index] ?? []);
    return Object.keys(pageTitles).length === 0 ? item : { ...item, pageTitles };
  });
}

export async function attachPageTitlesToOne<Item extends object>(
  item: Item,
  listOtherPaths?: (item: Item) => readonly string[],
): Promise<Item & NamedPages> {
  const [named] = await attachPageTitles([item], listOtherPaths);
  return named ?? item;
}
