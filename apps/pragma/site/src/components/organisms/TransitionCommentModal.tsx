/** @Feature transitions */

import { TRANSITION_COMMENT_MAX_LENGTH } from '@domain/input-limits.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { AutoGrowTextarea } from '../atoms/AutoGrowTextarea';
import { Button } from '../atoms/Button';
import { Sheet } from '../molecules/Sheet';
import { recordProductEvent } from '../../observability/product-event.adapter';
import { useTransitionDraft } from '../../lib/transition-draft.store';
import {
  useSaveTransitionComment,
  useTransitionComment,
} from '../../lib/queries/transitions.queries';

const TRANSITION_NOTE_ROWS = 3;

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
  const existing = useTransitionComment(songAId, songBId);
  const save = useSaveTransitionComment();
  const kept = useTransitionDraft(songAId, songBId);

  const draft = kept.text ?? existing.data?.comment.comment ?? '';

  const saveComment = (): void => {
    save.mutate(
      { a: songAId, b: songBId, comment: draft },
      {
        onSuccess: () => {
          recordProductEvent('transition_comment_saved');
          kept.discard();
          onClose();
        },
      },
    );
  };

  const loadFailure = existing.isError ? t('common.loadFailed') : null;
  const failure = save.isError ? t('gear.writeFailed') : loadFailure;

  return (
    <Sheet
      title={t('setlist.transitionCommentTitle')}
      label={t('setlist.transitionCommentTitle')}
      onClose={onClose}
      failure={failure}
      footer={
        <Button icon="check" variant="primary" onClick={saveComment} disabled={save.isPending}>
          {t('common.save')}
        </Button>
      }
    >
      <div>
        <p className="m-0 mb-4 text-meta text-ink-soft">
          {songATitle} <span className="text-ink-faint">▸</span> {songBTitle}
        </p>
        {existing.isLoading ? (
          <p className="m-0 mb-2 text-meta text-ink-soft">{t('common.loading')}</p>
        ) : null}
        <AutoGrowTextarea
          size="md"
          value={draft}
          onChange={(event) => kept.keep(event.target.value)}
          readOnly={existing.isLoading}
          aria-label={t('setlist.transitionCommentTitle')}
          rows={TRANSITION_NOTE_ROWS}
          maxLength={TRANSITION_COMMENT_MAX_LENGTH}
          className="font-display italic"
        />
      </div>
    </Sheet>
  );
}
