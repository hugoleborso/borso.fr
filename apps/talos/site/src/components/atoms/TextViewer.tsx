import type { JSX, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { markAsDialogInitialFocus, openAsModalDialog } from '../../lib/modal-dialog.adapter';
import { buttonVariants } from './button.variants';
import { Icon } from './Icon';
import { ViewerText } from './ViewerText';

export interface TextViewerProps {
  readonly title: string;
  readonly isTitleShown: boolean;
  readonly closeLabel: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function TextViewer({
  title,
  isTitleShown,
  closeLabel,
  onClose,
  children,
}: TextViewerProps): JSX.Element {
  return createPortal(
    <dialog
      ref={openAsModalDialog}
      aria-label={title}
      className="pinned inset-0 m-0 p-0 w-full max-w-none h-dvh max-h-none open:flex flex-col border-0 bg-surface sm:bg-bg text-ink"
      onPointerDown={(event) => event.stopPropagation()}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="flex flex-col w-full h-full sm:h-auto sm:max-h-[calc(100%-3rem)] sm:my-6 max-w-[680px] mx-auto pt-[env(safe-area-inset-top)] bg-surface sm:border sm:border-line sm:rounded-lg overflow-hidden">
        <header className="flex items-center gap-2 shrink-0 min-h-14 py-2 pl-5 sm:pl-10 pr-2 border-b border-line">
          {isTitleShown ? (
            <h2 className="m-0 min-w-0 flex-1 text-heading text-ink text-balance wrap-anywhere">
              {title}
            </h2>
          ) : null}
          <button
            type="button"
            aria-label={closeLabel}
            onClick={onClose}
            className={buttonVariants({
              variant: 'quiet',
              size: 'icon',
              className: 'shrink-0 ml-auto',
            })}
          >
            <Icon name="close" size={20} />
          </button>
        </header>
        <ViewerText>
          <div
            ref={markAsDialogInitialFocus}
            tabIndex={-1}
            className="px-5 sm:px-10 pt-5 sm:pt-8 pb-[max(2.5rem,env(safe-area-inset-bottom))] outline-none"
          >
            {children}
          </div>
        </ViewerText>
      </div>
    </dialog>,
    document.body,
  );
}
