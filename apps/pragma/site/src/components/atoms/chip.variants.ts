import { cva, type VariantProps } from 'class-variance-authority';

// @FollowsBlueprint atom-variant
export const chipVariants = cva(
  'inline-flex items-center gap-1.5 rounded-pill font-medium leading-none whitespace-nowrap',
  {
    variants: {
      tone: {
        default: 'bg-sunk text-ink-soft',
        solid: 'bg-ink text-paper',
        idea: 'bg-sunk text-ink-soft',
        to_play: 'bg-accent-soft text-accent-strong',
        wip: 'bg-warn-soft text-warn',
        rehearsed: 'bg-good-soft text-good',
        concert_ready: 'bg-ink text-paper',
        choice:
          'border-0 bg-glass text-ink cursor-pointer hover:bg-hover aria-pressed:bg-ink aria-pressed:text-paper ' +
          'data-selected:bg-ink data-selected:text-paper ' +
          'disabled:cursor-not-allowed disabled:text-ink-soft focus-visible:outline-3 focus-visible:outline-focus',
        stage:
          'border-0 bg-stage-scrim text-stage-ink cursor-pointer hover:bg-stage-bg ' +
          'aria-pressed:bg-stage-ink aria-pressed:text-stage-bg data-selected:bg-stage-ink data-selected:text-stage-bg ' +
          'focus-visible:outline-3 focus-visible:outline-stage-focus',
      },
      size: {
        sm: 'px-2 py-1 text-label',
        md: 'min-h-11 px-3 text-meta',
      },
    },
    defaultVariants: { tone: 'default', size: 'sm' },
  },
);

export type ChipVariantProps = VariantProps<typeof chipVariants>;
