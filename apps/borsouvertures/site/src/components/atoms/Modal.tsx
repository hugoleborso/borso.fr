import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';
import { Icon } from '@/components/atoms/Icon';
import type { ValueByFlag } from '@/lib/componentTable.types';

interface ModalProps {
  title: string;
  closeLabel: string;
  isTextViewer?: boolean;
  isWideSideways?: boolean;
  children: ReactNode;
  onClose: () => void;
}

const DIALOG_CLASS =
  'absolute open:flex flex-col mt-auto mb-0 mx-0 p-0 w-full max-w-none max-h-[88%] bg-transparent text-ink ' +
  'backdrop:absolute backdrop:bg-scrim roomy:m-auto roomy:w-[min(440px,90vw)]';

const SHEET_CLASS =
  // eslint-disable-next-line borso/no-vertical-scroll-container -- scrolls the one list of the sheet, such as the moves of Explore, or a text opened on purpose
  'flex flex-col gap-4 shorter:gap-2 min-h-0 overflow-y-auto px-4 pt-2 shorter:pt-0 ' +
  'pb-[max(1.25rem,env(safe-area-inset-bottom))] rounded-t-3xl bg-page ' +
  'roomy:p-5 roomy:rounded-card';

const TALL_WHEN_SHORT_CLASS = 'short:max-h-[min(96%,calc(100%-env(safe-area-inset-top)))]';

// @FollowsBlueprint component-lookup-table
const DIALOG_CLASS_BY_WIDE: ValueByFlag<string> = {
  true: DIALOG_CLASS + ' sideways:w-[min(760px,94vw)] ' + TALL_WHEN_SHORT_CLASS,
  false: DIALOG_CLASS,
};

// @FollowsBlueprint component-lookup-table
const SHEET_CLASS_BY_WIDE: ValueByFlag<string> = {
  true: SHEET_CLASS + ' short:gap-2 short:pt-0',
  false: SHEET_CLASS,
};

const CLOSE_CLASS =
  'inline-flex items-center justify-center size-12 -mr-2 rounded-control text-ink hover:bg-surface';

// @FollowsBlueprint ref-callback-browser-api
function openAsModalDialog(dialog: HTMLDialogElement | null): () => void {
  dialog?.showModal();
  return () => dialog?.close();
}

// @FollowsBlueprint atom-plain
export function Modal({
  title,
  closeLabel,
  isTextViewer = false,
  isWideSideways = false,
  children,
  onClose,
}: ModalProps) {
  return createPortal(
    <dialog
      ref={openAsModalDialog}
      className={DIALOG_CLASS_BY_WIDE[`${isWideSideways}`]}
      aria-label={title}
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
    >
      <div
        className={SHEET_CLASS_BY_WIDE[`${isWideSideways}`]}
        data-text-viewer={isTextViewer ? '' : undefined}
      >
        <div className="flex items-center justify-between gap-3 pt-2">
          <DisplayTitle text={title} size="section" />
          <button
            type="button"
            className={CLOSE_CLASS}
            aria-label={closeLabel}
            title={closeLabel}
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}
