import { cva, type VariantProps } from 'class-variance-authority';

const COARSE_POINTER_MIN_HEIGHT = 'min-h-11';
const IOS_ZOOM_FREE_TEXT_SIZE = 'text-body';

// @FollowsBlueprint atom-variant
export const inputVariants = cva(
  'w-full rounded-md border outline-none transition-colors ' +
    'disabled:cursor-not-allowed disabled:bg-sunk disabled:text-ink-faint disabled:opacity-100',
  {
    variants: {
      tone: {
        paper:
          'bg-raised border-rule-strong text-ink focus:border-accent placeholder:text-ink-faint',
        stage: 'bg-stage-bg border-stage-line text-stage-ink',
      },
      size: {
        sm: `${COARSE_POINTER_MIN_HEIGHT} ${IOS_ZOOM_FREE_TEXT_SIZE} px-2.5 py-1.5`,
        md: `${COARSE_POINTER_MIN_HEIGHT} ${IOS_ZOOM_FREE_TEXT_SIZE} px-3 py-2`,
      },
    },
    defaultVariants: { size: 'md', tone: 'paper' },
  },
);

export type InputVariantProps = VariantProps<typeof inputVariants>;
