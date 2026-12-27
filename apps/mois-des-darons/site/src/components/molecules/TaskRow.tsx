import { useTranslation } from 'react-i18next';
import { selectTimeLeft, selectTimeLeftKey } from '../../lib/countdown.core';
import { selectDiscardLabelKey } from '../../lib/discard-label.core';
import type { Task } from '../../lib/queries/tasks.queries';
import { selectLimitLabelKey } from '../../lib/task-limit-label.core';
import { Icon } from '../atoms/Icon';
import { ListRow } from '../atoms/ListRow';

const WORD_CLASS = 'font-sans text-[0.9375rem] leading-tight font-bold whitespace-nowrap';

interface TaskRowProps {
  readonly task: Task;
  readonly isDone: boolean;
  readonly now: Date;
  readonly titleLines?: 'all' | 'two';
  readonly onOpen: () => void;
}

// @FollowsBlueprint molecule-presentational
export function TaskRow({ task, isDone, now, titleLines = 'all', onOpen }: TaskRowProps) {
  const { t } = useTranslation();
  const { status } = task;
  const isTitleCut = titleLines === 'two';
  const title = isTitleCut ? (
    <span className="line-clamp-2 wrap-anywhere">{task.title}</span>
  ) : (
    task.title
  );
  const row = { title, detail: t(selectLimitLabelKey(task.limit)), onOpen };

  const isVoting = status.kind === 'voting';
  const ownVote = 'ownVote' in task ? task.ownVote : null;
  const isDiscarded = status.kind === 'discarded';

  if (isVoting) {
    const timeLeft = selectTimeLeft(status.closesAt, now);
    const closing =
      timeLeft === null ? null : (
        <>
          <span className="sr-only">{t('tasks.time-left.label')}</span>{' '}
          {t(selectTimeLeftKey(timeLeft), timeLeft)}
        </>
      );
    const hasClosing = closing !== null;
    if (ownVote !== null) {
      const isPoints = ownVote.kind === 'points';
      return (
        <ListRow
          {...row}
          detail={
            <>
              {row.detail}
              {hasClosing ? <> · {closing}</> : null}
            </>
          }
          endVariant="words"
          end={
            <span className="flex items-center gap-1.5">
              <span className="text-brick">
                <Icon name="done" className="size-5" strokeWidth={3} />
              </span>
              <span className="sr-only">{t('tasks.vote.own')}</span>{' '}
              <span className="flex min-w-11 justify-end">
                {isPoints ? (
                  ownVote.points
                ) : (
                  <span className={WORD_CLASS}>{t('tasks.vote.refusal')}</span>
                )}
              </span>
            </span>
          }
        />
      );
    }
    if (!hasClosing) return <ListRow {...row} />;
    return (
      <ListRow {...row} endVariant="words" end={<span className={WORD_CLASS}>{closing}</span>} />
    );
  }
  if (isDiscarded) {
    return (
      <ListRow
        {...row}
        end={<span className={WORD_CLASS}>{t(selectDiscardLabelKey(status.reason))}</span>}
      />
    );
  }
  if (isDone) {
    return (
      <ListRow
        {...row}
        end={
          <span className="text-brick">
            <Icon name="done" className="size-7" strokeWidth={3} />
            <span className="sr-only">{t('tasks.done.once')}</span>
          </span>
        }
      />
    );
  }
  return (
    <ListRow
      {...row}
      endVariant="points"
      end={
        <>
          {status.points}
          <span className="sr-only">{t('tasks.points')}</span>
        </>
      }
    />
  );
}
