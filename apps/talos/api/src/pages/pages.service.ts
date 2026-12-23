import { TalosError } from '../helpers/errors/talos-error.types';
import { readSummarizedMemoryPage } from '../memory/memory-pwa.service';
import { type Page, projectStoredPage } from './pages.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

// @FollowsBlueprint service-read-model
export async function readPage(slug: string): Promise<Page> {
  try {
    const page = await readSummarizedMemoryPage(slug);
    addWideEventFields({
      'page.type': page.type,
      'page.is_summarized': page.summarizedOn !== null,
    });
    return projectStoredPage(page);
  } catch (error) {
    if (error instanceof TalosError && error.code === 'memory-not-found') {
      throw new TalosError('page-not-found');
    }
    throw error;
  }
}
