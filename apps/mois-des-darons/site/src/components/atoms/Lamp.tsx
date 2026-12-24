import { clsx } from 'clsx';
import { fitText } from '../../lib/text-fit.adapter';
import { Icon } from './Icon';

const LARGEST_WORDS_PIXELS = 32;
const fitWords = (words: HTMLElement | null) => fitText(words, LARGEST_WORDS_PIXELS);

const LOOK_BY_STATE = {
  on: { icon: 'lit', disc: 'bg-brick text-paper ring-4 ring-heat-1', label: 'text-ink' },
  off: { icon: 'unlit', disc: 'bg-sunk text-ink-mute ring-1 ring-line', label: 'text-ink-mute' },
} as const;

interface LampProps {
  readonly state: keyof typeof LOOK_BY_STATE;
  readonly label: string;
  readonly detail: string;
}

// @FollowsBlueprint atom-lookup-variants
export function Lamp({ state, label, detail }: LampProps) {
  const { icon, disc, label: labelClass } = LOOK_BY_STATE[state];
  return (
    <div className="@container-size absolute inset-0">
      <div className="flex size-full items-center gap-[min(0.875rem,4cqw)] pl-1">
        <span
          className={clsx(
            'grid size-[min(64cqh,30cqw)] shrink-0 place-items-center rounded-full',
            disc,
          )}
        >
          <Icon name={icon} className="size-3/5" />
        </span>
        <div className="flex min-w-0 flex-1 items-center self-stretch">
          <p
            key={`${label} ${detail}`}
            ref={fitWords}
            className="group w-full leading-[1.15] data-cramped:wrap-anywhere"
          >
            <span className={clsx('block font-extrabold', labelClass)}>{label}</span>
            <span className="block text-[length:max(0.75rem,0.75em)] font-medium whitespace-nowrap text-ink-mute group-data-cramped:whitespace-normal">
              {detail}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
