import {
  listContentDirectory,
  readContentFile,
  readContentFiles,
} from '../content/content.service';
import { listWikilinkTargets, type NamedPages } from '@domain/markdown-page.core';
import { TalosError } from '../helpers/errors/talos-error.types';
import { attachPageTitlesToOne } from '../memory/memory-pwa.service';
import { type Brief, buildJournalPath, readBrief } from '../today/today.core';
import {
  buildReviewPath,
  type HistoryIndex,
  isHistoryFile,
  type Review,
  readReview,
  selectHistoryIndex,
} from './history.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const JOURNAL_DIRECTORY = 'journal';

function listPathsInText(entry: { readonly markdown: string }): string[] {
  return listWikilinkTargets(entry.markdown);
}

// @FollowsBlueprint service-read-model
export async function readHistoryIndex(): Promise<HistoryIndex> {
  const files = (await listContentDirectory(JOURNAL_DIRECTORY)).filter(isHistoryFile);
  addWideEventFields({ 'history.files': files.length });
  return selectHistoryIndex(await readContentFiles(files));
}

export async function readPastBrief(date: string): Promise<Brief & NamedPages> {
  addWideEventFields({ 'history.brief_date': date });
  const journal = await readContentFile(buildJournalPath(date));
  const brief = journal === null ? null : readBrief(date, journal);
  if (brief === null) throw new TalosError('brief-not-found');
  return await attachPageTitlesToOne(brief, listPathsInText);
}

export async function readWeeklyReview(week: string): Promise<Review & NamedPages> {
  addWideEventFields({ 'history.review_week': week });
  const markdown = await readContentFile(buildReviewPath(week));
  if (markdown === null) throw new TalosError('review-not-found');
  return await attachPageTitlesToOne(readReview(week, markdown), listPathsInText);
}
