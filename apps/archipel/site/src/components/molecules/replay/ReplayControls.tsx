import { clsx } from 'clsx';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';
import { PaperButton } from '@site/components/atoms/history/PaperButton';
import type { PlaybackSpeed } from '@site/lib/replay/replay-playback.store';
import { FastForward, Pause, Play, SkipBack, StepBack, StepForward } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface ReplayControlsProps {
  readonly applied: number;
  readonly recordCount: number;
  readonly marks: readonly number[];
  readonly isPlaying: boolean;
  readonly speed: PlaybackSpeed;
  readonly onSeek: (applied: number) => void;
  readonly onPlay: () => void;
  readonly onPause: () => void;
  readonly onCycleSpeed: () => void;
}

const PERCENT = 100;

// @FollowsBlueprint molecule-presentational
export function ReplayControls({
  applied,
  recordCount,
  marks,
  isPlaying,
  speed,
  onSeek,
  onPlay,
  onPause,
  onCycleSpeed,
}: ReplayControlsProps) {
  const { t } = useTranslation('replay');
  const shareOf = (value: number) => `${(value / Math.max(1, recordCount)) * PERCENT}%`;
  return (
    <div className="flex flex-col gap-3 pb-2">
      <div className="relative flex h-11 items-center">
        <span
          aria-hidden="true"
          className="bg-parchment-edge absolute inset-x-0 h-1.5 rounded-full"
        />
        <span
          aria-hidden="true"
          className="bg-gold absolute left-0 h-1.5 rounded-full"
          style={{ width: shareOf(applied) }}
        />
        {marks.map((mark) => (
          <span
            key={mark}
            aria-hidden="true"
            className="bg-parchment absolute h-3 w-0.5"
            style={{ left: shareOf(mark) }}
          />
        ))}
        <input
          type="range"
          min={0}
          max={recordCount}
          step={1}
          value={applied}
          aria-label={t('scrubber', { applied, total: recordCount })}
          className="relative h-11 w-full cursor-pointer appearance-none bg-transparent [&::-moz-range-thumb]:size-7 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-parchment-edge [&::-moz-range-thumb]:bg-parchment-light [&::-webkit-slider-thumb]:size-7 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-parchment-edge [&::-webkit-slider-thumb]:bg-parchment-light"
          onChange={(event) => onSeek(Number(event.target.value))}
        />
      </div>
      <div className="flex items-center gap-2">
        <PaperButton label={t('first')} onClick={() => onSeek(0)}>
          <SkipBack aria-hidden="true" className="size-5" />
        </PaperButton>
        <PaperButton label={t('previous')} onClick={() => onSeek(applied - 1)}>
          <StepBack aria-hidden="true" className="size-5" />
        </PaperButton>
        <button
          type="button"
          aria-label={isPlaying ? t('pause') : t('play')}
          className={clsx(
            RAISED_BUTTON_CLASS_BY_TONE.go,
            'flex size-15 shrink-0 items-center justify-center rounded-full',
          )}
          onClick={isPlaying ? onPause : onPlay}
        >
          {isPlaying ? (
            <Pause aria-hidden="true" className="size-7" fill="currentColor" />
          ) : (
            <Play aria-hidden="true" className="size-7" fill="currentColor" />
          )}
        </button>
        <PaperButton label={t('next')} onClick={() => onSeek(applied + 1)}>
          <StepForward aria-hidden="true" className="size-5" />
        </PaperButton>
        <span className="flex-1" />
        <PaperButton label={t('speed', { speed })} onClick={onCycleSpeed}>
          <FastForward aria-hidden="true" className="size-5" />
          <span className="font-display text-sm">×{speed}</span>
        </PaperButton>
      </div>
    </div>
  );
}
