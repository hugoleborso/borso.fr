import { useTranslation } from 'react-i18next';
import { Icon } from '../atoms/Icon';
import type { SliderPlay } from './slider-play.hook';

interface SliderBarProps {
  readonly label: string;
  readonly positionLabel: string;
  readonly play: SliderPlay;
}

// @FollowsBlueprint molecule-presentational
export function SliderBar({ label, positionLabel, play }: SliderBarProps) {
  const { t } = useTranslation();
  const { position, lastPosition, isPlaying, moveTo, togglePlay, pause } = play;
  return (
    <div className="@container relative h-8 shrink-0 bg-sunk text-ink lg:h-11">
      <div className="absolute inset-x-0 -inset-y-1.5 flex items-stretch gap-1 pr-2.5 lg:inset-y-0">
        <button
          type="button"
          aria-label={isPlaying ? t('boards.pause') : t('boards.play')}
          onClick={togglePlay}
          className="flex w-11 shrink-0 items-center justify-center text-brick hover:text-brick-deep focus-visible:-outline-offset-3"
        >
          <Icon name={isPlaying ? 'pause' : 'play'} className="size-5 fill-current" />
        </button>
        <input
          type="range"
          min={0}
          max={lastPosition}
          value={position}
          aria-label={label}
          aria-valuetext={positionLabel}
          onPointerDown={pause}
          onChange={(event) => {
            moveTo(event.target.valueAsNumber);
          }}
          className="hidden min-w-0 flex-1 cursor-pointer @min-[15rem]:block"
        />
        <output className="flex min-w-0 flex-1 items-center text-xs leading-tight font-bold @min-[15rem]:flex-none @min-[15rem]:basis-30 @min-[15rem]:pl-1.5 lg:text-sm lg:leading-tight lg:@min-[15rem]:basis-36">
          <span className="line-clamp-2 wrap-anywhere">{positionLabel}</span>
        </output>
      </div>
    </div>
  );
}
