import { clsx } from 'clsx';
import { fitText } from '../../lib/text-fit.adapter';

const LARGEST_READING_PIXELS = 28;

const LOOK_BY_VARIANT = {
  poster: {
    fit: (text: HTMLElement | null) => fitText(text, Number.POSITIVE_INFINITY),
    text: 'font-display leading-[1.15] text-balance uppercase',
  },
  plain: {
    fit: (text: HTMLElement | null) => fitText(text, LARGEST_READING_PIXELS),
    text: 'leading-snug font-medium text-pretty',
  },
} as const;

interface PosterTextProps {
  readonly children: string;
  readonly variant: keyof typeof LOOK_BY_VARIANT;
}

// @FollowsBlueprint atom-lookup-variants
export function PosterText({ children, variant }: PosterTextProps) {
  const { fit, text } = LOOK_BY_VARIANT[variant];
  return (
    <div className="absolute inset-0 flex items-center">
      <p
        key={`${variant} ${children}`}
        ref={fit}
        className={clsx(
          'w-full whitespace-pre-line data-cramped:wrap-anywhere data-overfull:line-clamp-(--fitting-lines)',
          text,
        )}
      >
        {children}
      </p>
    </div>
  );
}
