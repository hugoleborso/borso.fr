import type { JSX, ReactNode } from 'react';
import { openAsModalDialog } from '../../lib/modal-dialog.adapter';
import { buttonVariants } from './button.variants';
import { composeClassName } from './class-name.utils';
import { Icon } from './Icon';

export interface BottomSheetProps {
  readonly title: string;
  readonly closeLabel: string;
  readonly height?: 'content' | 'full';
  readonly onClose: () => void;
  readonly children: ReactNode;
}

const DIALOG_CLASS_NAME =
  // eslint-disable-next-line borso/no-vertical-scroll-container -- a full sheet is taller than a phone held sideways, and its actions are at its end.
  'pinned inset-0 m-0 p-0 w-full max-w-none h-dvh max-h-none open:flex flex-col overflow-y-auto bg-transparent text-ink backdrop:bg-transparent';

const SHEET_CLASS_NAME =
  'relative flex flex-col w-full max-w-[560px] mt-auto mx-auto rounded-t-lg bg-surface-raised shadow-2 px-4 pt-2 pb-[max(16px,env(safe-area-inset-bottom))]';

const HEIGHT_CLASS_NAME = {
  content: 'min-h-0 max-h-[85dvh] short:max-h-[92dvh]',
  full: 'h-[85dvh] short:h-[92dvh] min-h-[27rem]',
} as const;

// @FollowsBlueprint atom-plain
export function BottomSheet({
  title,
  closeLabel,
  height = 'content',
  onClose,
  children,
}: BottomSheetProps): JSX.Element {
  return (
    <dialog
      ref={openAsModalDialog}
      aria-label={title}
      className={DIALOG_CLASS_NAME}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        data-sheet-scrim=""
        onClick={onClose}
        className="pinned inset-0 w-full h-full bg-scrim border-0 cursor-default"
      />
      <div className={composeClassName(SHEET_CLASS_NAME, HEIGHT_CLASS_NAME[height])}>
        <div className="relative flex justify-end">
          <span
            aria-hidden="true"
            className="absolute left-1/2 top-1 -translate-x-1/2 w-10 h-1 rounded-full bg-line-strong"
          />
          <button
            type="button"
            aria-label={closeLabel}
            onClick={onClose}
            className={buttonVariants({ variant: 'quiet', size: 'icon', className: '-mr-2 -mt-1' })}
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
