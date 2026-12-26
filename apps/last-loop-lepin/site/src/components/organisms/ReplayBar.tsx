import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { formatHourMinute } from '../../lib/formatters.utils';
import type { NameSize } from '../../lib/name-size.utils';
import {
  type ReplayInstantLabel,
  type ReplayMarks,
  selectCaptionNameSize,
} from '../../routes/archived-race.core';
import {
  REPLAY_SPEEDS,
  type ReplayBounds,
  type ReplaySpeed,
  readReplaySpeed,
  replayFractionAt,
  REPLAY_SEEK_STEP_MS,
} from '../../routes/replay-playback.core';
import { SegmentedChoice } from '../atoms/SegmentedChoice';

const PERCENT = 100;

const CAPTION_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'font-mono leading-[15px]',
  long: 'font-display font-semibold leading-[13px] lg:font-mono lg:font-normal lg:leading-[15px]',
};

interface ReplayBarProps {
  readonly bounds: ReplayBounds;
  readonly instantMs: number;
  readonly label: ReplayInstantLabel;
  readonly marks: ReplayMarks;
  readonly isRunning: boolean;
  readonly speed: ReplaySpeed;
  readonly onToggle: () => void;
  readonly onSeek: (instantMs: number) => void;
  readonly onSpeed: (speed: ReplaySpeed) => void;
}

// @FollowsBlueprint organism-presentational
export function ReplayBar({
  bounds,
  instantMs,
  label,
  marks,
  isRunning,
  speed,
  onToggle,
  onSeek,
  onSpeed,
}: ReplayBarProps) {
  const { t } = useTranslation();
  const progressPercent = replayFractionAt(instantMs, bounds) * PERCENT;
  return (
    <section
      aria-label={t('archived-race.replay-label')}
      className="flex shrink-0 flex-col gap-1 border-t-2 border-ink bg-card px-3.5 pb-1 pt-2 short:pt-1 print:hidden"
    >
      <div className="mx-auto grid w-full max-w-2xl grid-cols-[44px_minmax(0,1fr)_136px] items-center gap-x-2.5 gap-y-1 sm:grid-cols-[44px_minmax(0,1fr)_168px] sm:gap-y-0">
        <button
          type="button"
          aria-label={t(isRunning ? 'archived-race.pause' : 'archived-race.play')}
          onClick={onToggle}
          className="flex h-11 w-11 items-center justify-center border-2 border-ink bg-rust font-mono text-[16px] font-bold text-on-rust sm:row-span-2"
        >
          {isRunning ? '❚❚' : '▶'}
        </button>
        <strong className="font-display text-[22px] font-black leading-none" aria-live="off">
          {t(label.key, {
            loop: label.loop,
            clock: formatHourMinute(new Date(label.clockMs)),
          })}
        </strong>
        <div className="sm:row-span-2">
          <SegmentedChoice
            label={t('archived-race.speed')}
            options={REPLAY_SPEEDS.map((option) => ({
              value: String(option),
              label: t('archived-race.speed-value', { speed: option }),
            }))}
            selected={String(speed)}
            onSelect={(value) => {
              onSpeed(readReplaySpeed(value));
            }}
          />
        </div>
        <p
          className={clsx(
            'col-span-3 m-0 min-h-[30px] break-words text-[12px] sm:col-span-1 sm:col-start-2 sm:min-h-0',
            CAPTION_CLASS_BY_SIZE[selectCaptionNameSize(label.caption)],
          )}
        >
          {t(label.caption.key, label.caption)}
        </p>
      </div>
      <div className="relative mx-auto h-9 w-full max-w-2xl">
        <div className="absolute inset-x-0 top-[13px] h-1 bg-line" />
        <div
          className="absolute left-0 top-[13px] h-1 bg-rust"
          style={{ width: `${progressPercent}%` }}
        />
        {marks.loopStarts.map((mark) => (
          <span
            key={mark.key}
            aria-hidden="true"
            className="absolute top-2 h-3.5 w-0.5 bg-ink"
            style={{ left: `${mark.fraction * PERCENT}%` }}
          />
        ))}
        {marks.loopStarts.map((mark) => (
          <span
            key={`${mark.key}-label`}
            aria-hidden="true"
            className="absolute top-6 -translate-x-1/2 font-mono text-[11px] text-ink-3"
            style={{ left: `${mark.fraction * PERCENT}%` }}
          >
            {t('archived-race.loop-mark', { loop: mark.loopIndex })}
          </span>
        ))}
        {marks.eliminations.map((mark) => (
          <span
            key={mark.key}
            aria-hidden="true"
            className="absolute top-0 -ml-1 h-2 w-2 rotate-45 bg-rust"
            style={{ left: `${mark.fraction * PERCENT}%` }}
          />
        ))}
        <input
          type="range"
          aria-label={t('archived-race.cursor')}
          min={bounds.startMs}
          max={bounds.endMs}
          step={REPLAY_SEEK_STEP_MS}
          value={instantMs}
          onChange={(event) => {
            onSeek(Number(event.target.value));
          }}
          className="absolute inset-x-0 top-0 h-7 w-full cursor-pointer appearance-none bg-transparent accent-rust [&::-moz-range-thumb]:h-6 [&::-moz-range-thumb]:w-6 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-rust [&::-moz-range-thumb]:bg-card [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-rust [&::-webkit-slider-thumb]:bg-card"
        />
      </div>
    </section>
  );
}
