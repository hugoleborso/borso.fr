import type { DraftStatusChange } from '@domain/draft-status.core';
import { type NamedPages, stripMarkdownExtension } from '@domain/markdown-page.core';
import {
  type FileEditor,
  listContentDirectory,
  readContentFiles,
} from '../content/content.service';
import { formatParisDate } from '../helpers/calendar/paris-clock.utils';
import { isMemoryConflict } from '../helpers/errors/error-response.core';
import { TalosError } from '../helpers/errors/talos-error.types';
import { attachPageTitles, readMemoryDraft, recordPwaChanges } from '../memory/memory-pwa.service';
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
import { addWideEventFields } from '@borso/shared/observability/wide-event';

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

type NamedDraft = Draft & NamedPages;

async function nameDrafts(drafts: readonly Draft[]): Promise<NamedDraft[]> {
  const named = await attachPageTitles(drafts, listRecipientPages);
  return named.map((draft) => nameRecipients(draft, draft.pageTitles ?? {}));
}

export async function listNamedDrafts(): Promise<NamedDraft[]> {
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
  const stored = await readMemoryDraft(memorySlug);
  const fileEdit = editor(stored?.markdown ?? null);
  if (stored === null || fileEdit.content === null) return fileEdit.outcome;
  const today = formatParisDate(change.now);
  try {
    await recordPwaChanges(
      fileEdit.commitMessage,
      [
        {
          op: 'draft.status',
          slug: memorySlug,
          ...planStoredDraftStatus(change.target, today),
          expectedStatus: stored.status,
        },
      ],
      change.now,
    );
  } catch (error) {
    if (isMemoryConflict(error)) return { kind: 'conflict' };
    throw error;
  }
  return fileEdit.outcome;
}

export async function deleteDraft(slug: string, now: Date): Promise<void> {
  addWideEventFields({ 'draft.action': 'delete' });
  const memorySlug = stripMarkdownExtension(buildDraftPath(slug));
  if ((await readMemoryDraft(memorySlug)) === null) throw new TalosError('draft-not-found');
  const response = await recordPwaChanges(
    `${DELETE_SUMMARY_PREFIX} ${slug}`,
    [{ op: 'draft.delete', slug: memorySlug }],
    now,
  );
  if (response.results[0]?.status !== 'updated') throw new TalosError('draft-not-found');
}

export async function changeDraftStatus(change: DraftChange): Promise<NamedDraft> {
  const today = formatParisDate(change.now);
  const editor: FileEditor<DraftStatusOutcome> = (current) =>
    changeDraftStatusFile(change.slug, current, { target: change.target, today });
  const draft = readChangedDraft(await editStoredDraft(change, editor));
  const [named = draft] = await nameDrafts([draft]);
  return named;
}
