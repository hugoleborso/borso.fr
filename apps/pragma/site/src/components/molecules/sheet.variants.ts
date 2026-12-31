import { cva, type VariantProps } from 'class-variance-authority';

// @FollowsBlueprint atom-variant
export const sheetVariants = cva(
  'm-0 mt-auto mx-auto w-full max-w-full sm:max-w-[34rem] flex flex-col overflow-hidden border-0 p-0 ' +
    'while-typing:pb-[calc(100dvh-var(--visual-viewport-height,100dvh))] ' +
    'rounded-t-sheet bg-raised text-ink shadow-overlay ' +
    'lg:mb-auto lg:rounded-sheet ' +
    'motion-safe:transition-transform motion-safe:duration-200',
  {
    variants: {
      size: {
        sheet: 'max-h-[92dvh] low-phone:max-h-[calc(100dvh-0.5rem)] lg:max-h-[85dvh]',
        full: 'h-[92dvh] max-h-[92dvh] lg:h-[85dvh] lg:max-h-[85dvh]',
        confirm: 'max-h-[60dvh]',
      },
    },
    defaultVariants: { size: 'sheet' },
  },
);

export type SheetVariantProps = VariantProps<typeof sheetVariants>;

export const SHEET_BODY_CLASS =
  'min-h-0 flex-auto overflow-y-auto overscroll-contain px-4 pb-4 ' +
  'has-[[data-fits-sheet]]:flex has-[[data-fits-sheet]]:flex-col ' +
  'cramped-room:group-has-[[data-scrolls-when-cramped]]/dialog:flex-none ' +
  'cramped-room:group-has-[[data-scrolls-when-cramped]]/dialog:overflow-visible';
