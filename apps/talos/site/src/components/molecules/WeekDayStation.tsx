import type { JSX } from 'react';
import { Chip } from '../atoms/Chip';
import type { ChipTone } from '../atoms/chip.variants';
import { composeClassName } from '../atoms/class-name.utils';
import { MeanderRail, type MeanderRailProps } from '../atoms/MeanderRail';
import { StackedTrack } from '../atoms/StackedTrack';
import { StationRing } from '../atoms/StationRing';

export interface WeekDayStationTag {
  readonly label: string;
  readonly tone: ChipTone;
}

export interface WeekDayStationProps {
  readonly rail: MeanderRailProps;
  readonly ringClassName: string;
  readonly isToday: boolean;
  readonly dayLabel: string;
  readonly hoursLabel: string;
  readonly filledShare: number;
  readonly pendingShare: number;
  readonly eveningLabel: string;
  readonly isEveningFree: boolean;
  readonly eveningTag: WeekDayStationTag | null;
  readonly toConfirmLabel: string | null;
  readonly sportLabel: string | null;
  readonly accessibleName: string;
  readonly onOpen: () => void;
}

// @FollowsBlueprint molecule-presentational
export function WeekDayStation({
  rail,
  ringClassName,
  isToday,
  dayLabel,
  hoursLabel,
  filledShare,
  pendingShare,
  eveningLabel,
  isEveningFree,
  eveningTag,
  toConfirmLabel,
  sportLabel,
  accessibleName,
  onOpen,
}: WeekDayStationProps): JSX.Element {
  return (
    <li className="border-b border-line last:border-b-0">
      <button
        type="button"
        aria-label={accessibleName}
        onClick={onOpen}
        className="relative flex items-start gap-1 w-full min-h-13 text-left bg-transparent border-0 font-[inherit] text-[inherit] cursor-pointer"
      >
        <MeanderRail {...rail} />
        <StationRing borderClassName={ringClassName} isMarked={isToday} />
        <span aria-hidden="true" className="flex min-w-0 flex-1 gap-2 py-2.5 pr-2">
          <span className="flex flex-col w-16 shrink-0">
            <span className="text-body-sm font-bold text-ink">{dayLabel}</span>
            <span className="font-mono text-mono-sm text-ink-muted whitespace-nowrap">
              {hoursLabel}
            </span>
          </span>
          <span className="flex flex-col gap-1 min-w-0 flex-1 pt-1.5">
            <StackedTrack filledShare={filledShare} pendingShare={pendingShare} />
            <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-body-sm">
              <span
                title={eveningLabel}
                className={composeClassName(
                  'min-w-0 wrap-anywhere line-clamp-2',
                  isEveningFree ? 'text-ink-muted' : 'text-ink',
                )}
              >
                {eveningLabel}
              </span>
              {eveningTag === null ? null : (
                <Chip tone={eveningTag.tone} className="h-5">
                  {eveningTag.label}
                </Chip>
              )}
              {toConfirmLabel === null ? null : (
                <span className="text-caption text-ink-muted">{toConfirmLabel}</span>
              )}
            </span>
            {sportLabel === null ? null : (
              <span className="text-caption text-success line-clamp-1" title={sportLabel}>
                {sportLabel}
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}
