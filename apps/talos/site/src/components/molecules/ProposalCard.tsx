import type { JSX, ReactNode } from 'react';
import { Card } from '../atoms/Card';
import { Chip } from '../atoms/Chip';
import { composeClassName } from '../atoms/class-name.utils';
import type { ChipTone } from '../atoms/chip.variants';
import { Icon } from '../atoms/Icon';
import { PRESSABLE_CLASS_NAME, usePressGesture } from '../../lib/press-gesture.hook';

export interface ProposalCardProps {
  readonly title: string;
  readonly categoryLabel: string;
  readonly priorityLabel: string;
  readonly priorityTone: ChipTone;
  readonly dateLabel: string;
  readonly children: ReactNode;
  readonly onLongPress: () => void;
}

// @FollowsBlueprint molecule-presentational
export function ProposalCard({
  title,
  categoryLabel,
  priorityLabel,
  priorityTone,
  dateLabel,
  children,
  onLongPress,
}: ProposalCardProps): JSX.Element {
  const press = usePressGesture({ onLongPress });
  return (
    <Card className="flex flex-col min-h-0 flex-auto">
      <article className="flex flex-col gap-3 min-h-0 flex-auto">
        <div
          {...press.handlers}
          className={composeClassName('flex flex-col gap-3', PRESSABLE_CLASS_NAME)}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip tone={priorityTone}>{priorityLabel}</Chip>
            <Chip tone="neutral">
              <Icon name="sparkles" size={13} />
              {categoryLabel}
            </Chip>
            <Chip tone="outline">
              <Icon name="calendar" size={13} />
              {dateLabel}
            </Chip>
          </div>
          <h2 className="m-0 text-heading text-ink">{title}</h2>
        </div>
        {children}
      </article>
    </Card>
  );
}
