import { clsx } from 'clsx';
import { fitText } from '../../lib/text-fit.adapter';
import { Icon } from './Icon';

const LARGEST_WORDS_PIXELS = { tile: 32, sheet: 96 } as const;

const LOOK_BY_PLACE = {
  tile: {
    fit: (words: HTMLElement | null) => fitText(words, LARGEST_WORDS_PIXELS.tile),
    frame: 'items-center gap-[min(0.875rem,4cqw)] pl-1',
    disc: 'size-[min(64cqh,30cqw)]',
    room: 'min-w-0 items-center self-stretch',
    words: '',
  },
  sheet: {
    fit: (words: HTMLElement | null) => fitText(words, LARGEST_WORDS_PIXELS.sheet),
    frame: 'flex-col items-center gap-3',
    disc: 'mt-[calc(50cqh-min(46cqh,50cqw))] size-[min(46cqh,50cqw)]',
    room: 'min-h-0 w-full items-start',
    words: 'text-center',
  },
} as const;

const LOOK_BY_STATE = {
  on: { icon: 'lit', disc: 'bg-brick text-paper ring-4 ring-heat-1', label: 'text-ink' },
  off: { icon: 'unlit', disc: 'bg-sunk text-ink-mute ring-1 ring-line', label: 'text-ink-mute' },
} as const;

interface LampProps {
  readonly state: keyof typeof LOOK_BY_STATE;
  readonly place: keyof typeof LOOK_BY_PLACE;
  readonly label: string;
  readonly detail: string;
}

// @FollowsBlueprint atom-lookup-variants
export function Lamp({ state, place, label, detail }: LampProps) {
  const { icon, disc, label: labelClass } = LOOK_BY_STATE[state];
  const look = LOOK_BY_PLACE[place];
  return (
    <div className="@container-size absolute inset-0">
      <div className={clsx('flex size-full', look.frame)}>
        <span className={clsx('grid shrink-0 place-items-center rounded-full', look.disc, disc)}>
          <Icon name={icon} className="size-3/5" />
        </span>
        <div className={clsx('flex flex-1', look.room)}>
          <p
            key={`${label} ${detail}`}
            ref={look.fit}
            className={clsx(
              'group w-full leading-[1.15] data-cramped:wrap-anywhere data-overfull:line-clamp-(--fitting-lines)',
              look.words,
            )}
          >
            <span className={clsx('block font-extrabold', labelClass)}>{label}</span>
            <span className="block text-[length:max(0.75rem,0.75em)] font-medium whitespace-nowrap text-ink-mute group-data-cramped:whitespace-normal group-data-overfull:hidden">
              {detail}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
