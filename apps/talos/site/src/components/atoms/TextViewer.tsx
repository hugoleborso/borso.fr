import type { JSX, ReactNode } from 'react';
import { openAsModalDialog } from '../../lib/modal-dialog.adapter';
import { buttonVariants } from './button.variants';
import { Icon } from './Icon';
import { ViewerText } from './ViewerText';

export interface TextViewerProps {
  readonly title: string;
  readonly closeLabel: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function TextViewer({ title, closeLabel, onClose, children }: TextViewerProps): JSX.Element {
  return (
    <dialog
      ref={openAsModalDialog}
      aria-label={title}
      className="fixed inset-0 m-0 p-0 w-full max-w-none h-dvh max-h-none border-0 bg-bg text-ink"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="flex flex-col h-full max-w-[640px] mx-auto px-4 pt-[max(8px,env(safe-area-inset-top))] pb-[env(safe-area-inset-bottom)]">
        <button
          type="button"
          aria-label={closeLabel}
          onClick={onClose}
          className={buttonVariants({
            variant: 'quiet',
            size: 'icon',
            className: 'self-end shrink-0 -mr-2',
          })}
        >
          <Icon name="close" size={20} />
        </button>
        <ViewerText>{children}</ViewerText>
      </div>
    </dialog>
  );
}
