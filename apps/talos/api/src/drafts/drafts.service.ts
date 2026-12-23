import type { DraftStatusChange } from '@domain/draft-status.core';
import { stripMarkdownExtension } from '@domain/markdown-page.core';
import {
  type FileEditor,
  listContentDirectory,
  readContentFiles,
} from '../content/content.service';
import { formatParisDate } from '../helpers/calendar/paris-clock.utils';
import { TalosError } from '../helpers/errors/talos-error.types';
import {
  attachPageTitles,
  recordPwaChanges,
  renderMemoryDraft,
} from '../memory/memory-pwa.service';
import {
  buildDraftPath,
  changeDraftStatusFile,
  type Draft,
  type DraftStatusOutcome,
  isDraftFile,
  listRecipientPages,
  nameRecipients,
  planStoredDraftStatus,
  selectDrafts,
} from './drafts.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const DRAFTS_DIRECTORY = 'etat/brouillons';
const DELETE_SUMMARY_PREFIX = 'pwa : brouillon supprimé';

function readChangedDraft(outcome: DraftStatusOutcome): Draft {
  addWideEventFields({ 'draft.outcome': outcome.kind });
  if (outcome.kind === 'not-found') throw new TalosError('draft-not-found');
  if (outcome.kind === 'conflict') throw new TalosError('draft-status-conflict');
  return outcome.draft;
}

// @FollowsBlueprint service-orchestration
export async function listDrafts(): Promise<Draft[]> {
  const files = (await listContentDirectory(DRAFTS_DIRECTORY)).filter(isDraftFile);
  const drafts = selectDrafts(await readContentFiles(files));
  addWideEventFields({ 'draft.stored': files.length, 'draft.listed': drafts.length });
  return drafts;
}

async function nameDrafts(drafts: readonly Draft[]): Promise<Draft[]> {
  const named = await attachPageTitles(drafts, listRecipientPages);
  return named.map(({ pageTitles = {}, ...draft }) => nameRecipients(draft, pageTitles));
}

export async function listNamedDrafts(): Promise<Draft[]> {
  return await nameDrafts(await listDrafts());
}

interface DraftChange {
  readonly slug: string;
  readonly target: DraftStatusChange;
  readonly now: Date;
}

async function editStoredDraft(
  change: DraftChange,
  editor: FileEditor<DraftStatusOutcome>,
): Promise<DraftStatusOutcome> {
  const memorySlug = stripMarkdownExtension(buildDraftPath(change.slug));
  const fileEdit = editor(await renderMemoryDraft(memorySlug));
  if (fileEdit.content === null) return fileEdit.outcome;
  const today = formatParisDate(change.now);
  await recordPwaChanges(
    fileEdit.commitMessage,
    [
      {
        op: 'draft.status',
        slug: memorySlug,
        ...planStoredDraftStatus(change.target, today),
      },
    ],
    change.now,
  );
  return fileEdit.outcome;
}

export async function deleteDraft(slug: string, now: Date): Promise<void> {
  addWideEventFields({ 'draft.action': 'delete' });
  const memorySlug = stripMarkdownExtension(buildDraftPath(slug));
  if ((await renderMemoryDraft(memorySlug)) === null) throw new TalosError('draft-not-found');
  const response = await recordPwaChanges(
    `${DELETE_SUMMARY_PREFIX} ${slug}`,
    [{ op: 'draft.delete', slug: memorySlug }],
    now,
  );
  if (response.results[0]?.status !== 'updated') throw new TalosError('draft-not-found');
}

export async function changeDraftStatus(change: DraftChange): Promise<Draft> {
  const today = formatParisDate(change.now);
  const editor: FileEditor<DraftStatusOutcome> = (current) =>
    changeDraftStatusFile(change.slug, current, { target: change.target, today });
  const draft = readChangedDraft(await editStoredDraft(change, editor));
  const [named = draft] = await nameDrafts([draft]);
  return named;
}
