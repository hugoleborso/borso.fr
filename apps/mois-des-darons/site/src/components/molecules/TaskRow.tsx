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
  readonly onOpen: () => void;
}

// @FollowsBlueprint molecule-presentational
export function TaskRow({ task, isDone, now, onOpen }: TaskRowProps) {
  const { t } = useTranslation();
  const { status } = task;
  const row = { title: task.title, detail: t(selectLimitLabelKey(task.limit)), onOpen };

  const isVoting = status.kind === 'voting';
  const isDiscarded = status.kind === 'discarded';

  if (isVoting) {
    if (status.closesAt === null) return <ListRow {...row} />;
    const timeLeft = selectTimeLeft(status.closesAt, now);
    return (
      <ListRow
        {...row}
        end={
          <span className={WORD_CLASS}>
            <span className="sr-only">{t('tasks.time-left.label')}</span>{' '}
            {t(selectTimeLeftKey(timeLeft), timeLeft)}
          </span>
        }
      />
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
