import type { ReactNode } from 'react';
import { openAsModalDialog } from '@borso/shared/modal-dialog/modal-dialog';
import { Icon } from '../atoms/Icon';

const DIALOG_CLASS =
  'pinned inset-0 m-0 flex h-full max-h-none w-full max-w-none items-end-safe justify-center border-0 bg-scrim p-0 backdrop:bg-transparent sm:items-center-safe';

interface BottomSheetProps {
  readonly title: string;
  readonly closeLabel: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function BottomSheet({ title, closeLabel, onClose, children }: BottomSheetProps) {
  return (
    <dialog
      ref={openAsModalDialog}
      className={DIALOG_CLASS}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="flex w-full flex-col gap-2 border-t-2 border-ink bg-paper px-4 pt-4 pb-6 text-ink sm:max-w-[480px] sm:border-2">
        <div className="flex items-start justify-between gap-2">
          <p className="m-0 font-display text-[18px] font-black uppercase leading-tight">{title}</p>
          <button
            type="button"
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center text-ink"
            aria-label={closeLabel}
            onClick={onClose}
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
