import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { openAsModalDialog } from '@borso/shared/modal-dialog/modal-dialog';
import { Icon } from '../atoms/Icon';

const DIALOG_CLASS =
  'pinned inset-0 m-0 flex h-full max-h-none w-full max-w-none flex-col border-0 bg-bg p-0 text-ink backdrop:bg-transparent';

const CLOSE_ICON_SIZE_PX = 24;

interface TextViewerProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly onClose: () => void;
}

// @FollowsBlueprint molecule-presentational
export function TextViewer({ title, children, onClose }: TextViewerProps) {
  const { t } = useTranslation();
  return (
    <dialog
      ref={openAsModalDialog}
      aria-label={title}
      className={DIALOG_CLASS}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="flex shrink-0 items-center justify-between gap-3 border-b-2 border-ink py-2 pr-2 pl-5">
        <h1 className="m-0 min-w-0 font-display type-26 font-black uppercase leading-tight">
          {title}
        </h1>
        <button
          type="button"
          className="flex h-11 w-11 shrink-0 items-center justify-center border-0 bg-transparent p-0 text-ink"
          aria-label={t('common.action.close')}
          onClick={onClose}
        >
          <Icon name="close" size={CLOSE_ICON_SIZE_PX} />
        </button>
      </header>
      <div
        data-text-viewer
        // eslint-disable-next-line borso/no-vertical-scroll-container -- The legal text opened on purpose, alone in its viewer, is the only thing that scrolls.
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <div className="mx-auto flex w-full max-w-[680px] flex-col gap-[18px] px-5 pt-4 pb-7">
          {children}
        </div>
      </div>
    </dialog>
  );
}
