import {
  listContentDirectory,
  readContentFile,
  readContentFiles,
} from '../content/content.service';
import { TalosError } from '../helpers/errors/talos-error.types';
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

// @FollowsBlueprint service-read-model
export async function readHistoryIndex(): Promise<HistoryIndex> {
  const files = (await listContentDirectory(JOURNAL_DIRECTORY)).filter(isHistoryFile);
  addWideEventFields({ 'history.files': files.length });
  return selectHistoryIndex(await readContentFiles(files));
}

export async function readPastBrief(date: string): Promise<Brief> {
  addWideEventFields({ 'history.brief_date': date });
  const journal = await readContentFile(buildJournalPath(date));
  const brief = journal === null ? null : readBrief(date, journal);
  if (brief === null) throw new TalosError('brief-not-found');
  return brief;
}

export async function readWeeklyReview(week: string): Promise<Review> {
  addWideEventFields({ 'history.review_week': week });
  const markdown = await readContentFile(buildReviewPath(week));
  if (markdown === null) throw new TalosError('review-not-found');
  return readReview(week, markdown);
}
