import type { ReactNode } from 'react';
import { openAsModalDialog } from '@borso/shared/modal-dialog/modal-dialog';

export interface SheetProps {
  readonly label: string;
  readonly closeLabel: string;
  readonly notice?: ReactNode;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function Sheet({ label, closeLabel, notice = null, onClose, children }: SheetProps) {
  return (
    <dialog
      ref={openAsModalDialog}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none flex-col justify-end bg-scrim p-0 text-text backdrop:bg-transparent open:flex"
    >
      {notice === null ? null : (
        <div className="mx-auto w-full max-w-lg shrink-0 px-4 pb-2">{notice}</div>
      )}
      <div className="mx-auto flex max-h-[90dvh] with-offer:short:max-h-full w-full max-w-lg flex-col gap-4 short:gap-2.5 overflow-y-auto rounded-t-sheet px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] short:pt-3 short:pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-outline bg-panel">
        {children}
      </div>
      <button
        type="button"
        aria-label={closeLabel}
        tabIndex={-1}
        onClick={onClose}
        className="order-first min-h-0 flex-1 cursor-default"
      />
    </dialog>
  );
}
