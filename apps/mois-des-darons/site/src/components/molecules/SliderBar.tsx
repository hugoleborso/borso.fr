import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { Icon } from '../atoms/Icon';
import type { SliderPlay } from './slider-play.hook';

const LOOK_BY_PLACE = {
  tile: {
    bar: 'h-8 lg:h-11',
    controls: 'absolute inset-x-0 -inset-y-1.5 lg:inset-y-0',
    slider: 'hidden @min-[15rem]:block',
    position:
      'flex-1 text-xs @min-[15rem]:flex-none @min-[15rem]:basis-30 @min-[15rem]:pl-1.5 lg:text-sm lg:@min-[15rem]:basis-36',
    name: 'line-clamp-2',
  },
  sheet: {
    bar: 'min-h-11',
    controls: 'min-h-11',
    slider: 'block',
    position: 'basis-2/5 py-1.5 pl-1.5 text-sm',
    name: '',
  },
  preview: {
    bar: 'min-h-11',
    controls: 'min-h-11',
    slider: 'block',
    position: 'basis-1/2 py-1 pl-1.5 text-xs lg:text-sm',
    name: '',
  },
} as const;

export type SliderPlace = keyof typeof LOOK_BY_PLACE;

interface SliderBarProps {
  readonly place: SliderPlace;
  readonly label: string;
  readonly positionLabels: readonly string[];
  readonly play: SliderPlay;
}

// @FollowsBlueprint molecule-presentational
export function SliderBar({ place, label, positionLabels, play }: SliderBarProps) {
  const { t } = useTranslation();
  const { position, lastPosition, isPlaying, moveTo, togglePlay, pause } = play;
  const look = LOOK_BY_PLACE[place];
  const isWhole = place !== 'tile';
  return (
    <div className={clsx('@container relative shrink-0 bg-sunk text-ink', look.bar)}>
      <div className={clsx('flex items-stretch gap-1 pr-2.5', look.controls)}>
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
          aria-valuetext={positionLabels[position]}
          onPointerDown={pause}
          onChange={(event) => {
            moveTo(event.target.valueAsNumber);
          }}
          className={clsx(
            'min-w-0 flex-1 cursor-pointer focus-visible:-outline-offset-3',
            look.slider,
          )}
        />
        <output className={clsx('grid min-w-0 items-center font-bold', look.position)}>
          {isWhole
            ? positionLabels.map((name, index) => (
                <span
                  key={index}
                  aria-hidden="true"
                  className="invisible col-start-1 row-start-1 leading-tight wrap-anywhere"
                >
                  {name}
                </span>
              ))
            : null}
          <span className={clsx('col-start-1 row-start-1 leading-tight wrap-anywhere', look.name)}>
            {positionLabels[position]}
          </span>
        </output>
      </div>
    </div>
  );
}
