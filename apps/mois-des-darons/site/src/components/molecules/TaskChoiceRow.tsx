import { useTranslation } from 'react-i18next';
import type { TaskChoice } from '../../lib/task-choice.core';
import { Icon } from '../atoms/Icon';
import { ListRow } from '../atoms/ListRow';

const CHECK_WIDTH = 3;

interface TaskChoiceRowProps {
  readonly choice: TaskChoice;
  readonly isPicked: boolean;
  readonly onPick: (taskId: string) => void;
}

// @FollowsBlueprint molecule-presentational
export function TaskChoiceRow({ choice, isPicked, onPick }: TaskChoiceRowProps) {
  const { t } = useTranslation();
  if (choice.isDone) {
    return (
      <ListRow
        title={<span className="font-semibold text-ink-mute">{choice.title}</span>}
        end={
          <span className="text-brick">
            <Icon name="done" strokeWidth={CHECK_WIDTH} />
            <span className="sr-only">{t('declare.done')}</span>
          </span>
        }
      />
    );
  }
  return (
    <ListRow
      title={choice.title}
      end={choice.points}
      endVariant="points"
      isCurrent={isPicked}
      onOpen={() => {
        onPick(choice.id);
      }}
    />
  );
}
