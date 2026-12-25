import type { JSX, ReactNode } from 'react';
import { Card } from '../atoms/Card';
import { Chip } from '../atoms/Chip';
import { composeClassName } from '../atoms/class-name.utils';
import type { ChipTone } from '../atoms/chip.variants';
import { Icon } from '../atoms/Icon';
import { LongText } from './LongText';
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
    <Card className="flex flex-col min-h-0 flex-auto short:py-3">
      <article className="flex flex-col gap-3 min-h-0 flex-auto short:gap-2">
        <div
          {...press.handlers}
          className={composeClassName('flex flex-col gap-3 short:gap-2', PRESSABLE_CLASS_NAME)}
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
          <div className="flex flex-col max-h-[clamp(3rem,calc(var(--screen-frame-height)-25.5rem),9rem)] short:max-h-18">
            <LongText
              title={title}
              titleLine={
                <h2 className="m-0 text-heading in-data-text-viewer:text-reading text-ink wrap-anywhere">
                  {title}
                </h2>
              }
            />
          </div>
        </div>
        {children}
      </article>
    </Card>
  );
}
