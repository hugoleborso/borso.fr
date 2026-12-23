import { TalosError } from '../helpers/errors/talos-error.types';
import { attachPageTitlesToOne, readSummarizedMemoryPage } from '../memory/memory-pwa.service';
import { applyStoredTitle, listPathsOfPage, type Page, projectStoredPage } from './pages.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

// @FollowsBlueprint service-read-model
export async function readPage(slug: string): Promise<Page> {
  try {
    const page = await readSummarizedMemoryPage(slug);
    addWideEventFields({
      'page.type': page.type,
      'page.is_summarized': page.summarizedOn !== null,
    });
    return applyStoredTitle(await attachPageTitlesToOne(projectStoredPage(page), listPathsOfPage));
  } catch (error) {
    if (error instanceof TalosError && error.code === 'memory-not-found') {
      throw new TalosError('page-not-found');
    }
    throw error;
  }
}
