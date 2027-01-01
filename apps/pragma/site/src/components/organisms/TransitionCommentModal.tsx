/** @Feature transitions */

import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { TRANSITION_COMMENT_MAX_LENGTH } from '@domain/input-limits.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { isSubmitDisabled } from '../../lib/form-submit.utils';
import { followSaving } from '../../lib/saving-follow-up.setup';
import { AutoGrowTextarea } from '../atoms/AutoGrowTextarea';
import { Button } from '../atoms/Button';
import { Sheet } from '../molecules/Sheet';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { recordProductEvent } from '../../observability/product-event.adapter';
import { useTransitionDraft } from '../../lib/transition-draft.store';
import {
  useSaveTransitionComment,
  useTransitionCommentsList,
} from '../../lib/queries/transitions.queries';
import { findStoredComment } from '../../lib/queries/transitions.utils';
import { ReadStatus } from '../molecules/ReadStatus';

const TRANSITION_NOTE_ROWS = 3;
const NO_NOTES: readonly never[] = [];

export interface TransitionCommentModalProps {
  readonly songAId: string;
  readonly songBId: string;
  readonly songATitle: string;
  readonly songBTitle: string;
  readonly onClose: () => void;
}

// @FollowsBlueprint organism-query-owning
export function TransitionCommentModal({
  songAId,
  songBId,
  songATitle,
  songBTitle,
  onClose,
}: TransitionCommentModalProps): JSX.Element {
  const { t } = useTranslation();
  const notes = useTransitionCommentsList();
  const save = useSaveTransitionComment();
  const isSaving = useIsSending(save.sends, { a: songAId, b: songBId });
  const drafts = useTransitionDraft(songAId, songBId);

  const stored = findStoredComment(notes.data?.comments ?? NO_NOTES, songAId, songBId);
  const saved = notes.data === undefined ? null : (stored ?? '');
  const draft = drafts.kept?.text ?? saved;

  const isLoading = draft === null;

  const saveComment = (): void => {
    if (draft === null) return;
    const seen = drafts.kept?.seen ?? { comment: stored };
    const comment = draft.trim();
    const sent = drafts.keepSent(draft, comment);
    followSaving(save.mutateAsync({ a: songAId, b: songBId, comment, seen }), {
      onSavedAnywhere: () => {
        recordProductEvent('transition_comment_saved');
        drafts.forgetSent(sent);
      },
      onSaved: onClose,
      onError: () => drafts.noteRefused(draft),
    });
  };

  return (
    <Sheet
      title={t('setlist.transitionCommentTitle')}
      label={t('setlist.transitionCommentTitle')}
      onClose={onClose}
      footer={
        <Button
          icon="check"
          variant="primary"
          onClick={saveComment}
          disabled={isSubmitDisabled(!isLoading, isSaving)}
        >
          {t('common.save')}
        </Button>
      }
    >
      <div>
        <p className="m-0 mb-4 text-meta text-ink-soft">
          {songATitle} <span className="text-ink-faint">▸</span> {songBTitle}
        </p>
        {draft === null ? (
          <ReadStatus outcome={selectReadOutcome([notes])} />
        ) : (
          <AutoGrowTextarea
            size="md"
            value={draft}
            onChange={(event) => drafts.type(event.target.value, { comment: stored })}
            aria-label={t('setlist.transitionCommentTitle')}
            rows={TRANSITION_NOTE_ROWS}
            maxLength={TRANSITION_COMMENT_MAX_LENGTH}
            className="font-display italic"
          />
        )}
      </div>
    </Sheet>
  );
}
