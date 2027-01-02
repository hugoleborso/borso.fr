/** @Feature tasks */

import { clsx } from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { selectTimeLeft, selectTimeLeftKey } from '../../lib/countdown.core';
import { selectDiscardLabelKey } from '../../lib/discard-label.core';
import { type Task, useLatestLimitPick } from '../../lib/queries/tasks.queries';
import { selectLimitLabelKey } from '../../lib/task-limit-label.core';
import { Button } from '../atoms/Button';
import { FailureNote } from '../atoms/FailureNote';
import { Icon } from '../atoms/Icon';
import { ScoreFigure } from '../atoms/ScoreFigure';
import { LongText } from '../molecules/LongText';
import { Sheet } from '../molecules/Sheet';
import {
  canChangeLimit,
  canDeleteTask,
  selectDeclarationStep,
  selectDoneLabelKey,
  selectVoteSection,
  type TaskReader,
} from './task-detail.core';
import { DeleteTaskButton } from './DeleteTaskButton';
import { TaskLimitPanel } from './TaskLimitPanel';
import { VotePanel } from './VotePanel';
import { FittedName } from '../atoms/FittedName';

const WORD_CLASS = 'font-display type-44 leading-tight text-brick';

interface TaskDetailSheetProps {
  readonly task: Task;
  readonly isDone: boolean;
  readonly reader: TaskReader;
  readonly onDeclare: () => void;
  readonly onClose: () => void;
}

// @FollowsBlueprint organism-presentational
export function TaskDetailSheet({
  task,
  isDone,
  reader,
  onDeclare,
  onClose,
}: TaskDetailSheetProps) {
  const { t } = useTranslation();
  const [isChangingLimit, setIsChangingLimit] = useState(false);
  const latestPick = useLatestLimitPick(task.id);
  const limitFailure = isChangingLimit ? (latestPick?.error ?? null) : null;
  const hasLimitFailure = limitFailure !== null;
  const refusedLimit = latestPick?.variables?.limit ?? task.limit;
  const { status } = task;
  const isAdopted = status.kind === 'adopted';
  const isDiscarded = status.kind === 'discarded';
  const isLimitOpen = canChangeLimit(task, reader);
  const isDeletable = canDeleteTask(task, reader);
  const voteSection = selectVoteSection(task, reader);
  const isOwnVote = voteSection.kind === 'own';
  const areVotesRevealed = voteSection.kind === 'revealed';
  const declarationStep = selectDeclarationStep(task, isDone, reader.phase);
  const isToDeclare = declarationStep === 'declare';
  const isAlreadyDone = declarationStep === 'done';

  const renderOutcome = () => {
    if (isAdopted) {
      return (
        <>
          <ScoreFigure size="medium">{status.points}</ScoreFigure>
          <span className="sr-only">
            {status.points} {t('tasks.points')}
          </span>
        </>
      );
    }
    if (isDiscarded) {
      return <span className={WORD_CLASS}>{t(selectDiscardLabelKey(status.reason))}</span>;
    }
    const timeLeft = selectTimeLeft(status.closesAt, reader.now);
    if (timeLeft === null) return null;
    return (
      <span className="flex items-center gap-2 text-brick">
        <Icon name="time" className="size-7.5" strokeWidth={2.5} />
        <span className="sr-only">{t('tasks.time-left.label')}</span>
        <span className="font-display text-4xl leading-tight">
          {t(selectTimeLeftKey(timeLeft), timeLeft)}
        </span>
      </span>
    );
  };

  const outcome = renderOutcome();
  const hasOutcome = outcome !== null;

  return (
    <Sheet title={task.title} onClose={onClose} spacing={isChangingLimit ? 'tight' : 'regular'}>
      <div className="flex items-center gap-5">
        {hasOutcome ? <div className="shrink-0">{outcome}</div> : null}
        <div className="min-w-0 flex-1">
          <p className="text-[1.0625rem] leading-tight font-bold">
            {t(selectLimitLabelKey(task.limit))}
          </p>
          {hasLimitFailure ? (
            <FailureNote
              failure={limitFailure}
              refusedValue={t(selectLimitLabelKey(refusedLimit))}
            />
          ) : (
            <p className="mt-1 text-sm leading-tight font-medium wrap-break-word text-ink-mute">
              {t('tasks.proposed-by', { pseudo: task.proposedBy.pseudo })}
            </p>
          )}
        </div>
        <div
          className={clsx(
            'flex shrink-0 gap-2 empty:hidden',
            hasOutcome ? 'flex-col sm:flex-row sideways:flex-row' : null,
          )}
        >
          {isLimitOpen ? (
            <Button
              variant="quiet"
              size="icon"
              aria-expanded={isChangingLimit}
              aria-label={t('tasks.limit.change')}
              title={t('tasks.limit.change')}
              onClick={() => {
                setIsChangingLimit(!isChangingLimit);
              }}
            >
              <Icon name="edit" className="size-5" />
            </Button>
          ) : null}
          <DeleteTaskButton
            taskId={task.id}
            canDelete={isDeletable && !isChangingLimit}
            onDeleted={onClose}
          />
        </div>
      </div>
      {isLimitOpen && isChangingLimit ? (
        <TaskLimitPanel taskId={task.id} limit={task.limit} />
      ) : null}
      {task.detail === null ? null : (
        <LongText
          title={task.title}
          text={task.detail}
          fit={isChangingLimit ? 'beside-a-choice' : 'by-height'}
        />
      )}
      {isOwnVote ? (
        <VotePanel taskId={task.id} ownVote={voteSection.ownVote} canVote={voteSection.canVote} />
      ) : null}
      {areVotesRevealed ? (
        <section aria-label={t('tasks.votes')}>
          <ul className="border-t border-line">
            {voteSection.votes.map(({ adminId, adminPseudo, vote }) => {
              const isPoints = vote.kind === 'points';
              return (
                <li
                  key={adminId}
                  className="flex min-h-11 items-center justify-between gap-3 border-b border-line text-base font-bold"
                >
                  <FittedName>{adminPseudo}</FittedName>
                  {isPoints ? (
                    <span className="font-display text-2xl font-normal">{vote.points}</span>
                  ) : (
                    <span className="text-brick">{t('tasks.vote.refusal')}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {isToDeclare ? (
        <Button size="lg" onClick={onDeclare}>
          <Icon name="done" strokeWidth={3} />
          {t('screen.declare')}
        </Button>
      ) : null}
      {isAlreadyDone ? (
        <p className="flex min-h-15 items-center justify-center gap-3 bg-sunk text-lg font-bold">
          <Icon name="done" className="size-7 text-brick" strokeWidth={3} />
          {t(selectDoneLabelKey(task.limit))}
        </p>
      ) : null}
    </Sheet>
  );
}
