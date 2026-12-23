import { clsx } from 'clsx';

const CLASS_BY_TONE = {
  bottle: 'bg-bottle',
  mustard: 'bg-mustard-deep',
  brick: 'bg-brick',
} as const;

const CLASS_BY_SIZE = {
  sm: 'rounded-[2px] px-1.5 py-0.5 text-xs tracking-[0.1em]',
  md: 'rounded-[3px] px-2.5 py-1 text-base tracking-[0.12em]',
  lg: 'rounded-[3px] px-3.5 py-1.5 text-2xl tracking-[0.12em]',
  xl: 'rounded-[4px] px-5 py-2 text-6xl tracking-[0.08em]',
} as const;

const CLASS_BY_TILT = {
  left: '-rotate-3',
  right: 'rotate-2',
  slight: '-rotate-1',
  none: '',
} as const;

interface LabelTapeProps {
  readonly children: string;
  readonly tone?: keyof typeof CLASS_BY_TONE;
  readonly size?: keyof typeof CLASS_BY_SIZE;
  readonly tilt?: keyof typeof CLASS_BY_TILT;
}

// @FollowsBlueprint atom-lookup-variants
export function LabelTape({
  children,
  tone = 'bottle',
  size = 'sm',
  tilt = 'slight',
}: LabelTapeProps) {
  return (
    <span
      className={clsx(
        'inline-block w-fit bg-gloss font-tape leading-tight font-bold whitespace-nowrap text-white uppercase tabular-nums shadow-tape text-shadow-emboss',
        CLASS_BY_TONE[tone],
        CLASS_BY_SIZE[size],
        CLASS_BY_TILT[tilt],
      )}
    >
      {children}
    </span>
  );
}
