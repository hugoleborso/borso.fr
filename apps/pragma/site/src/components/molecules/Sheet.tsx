import type { JSX, ReactNode, SyntheticEvent } from 'react';
import { Dialog, Modal, ModalOverlay } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { keepFocusInside } from '../../lib/modal-dialog.adapter';
import { selectTitleSize, type TitleSize } from '../../lib/title-size.utils';
import { composeClassName } from '../atoms/class-name.utils';
import { IconButton } from '../atoms/IconButton';
import { RecordName } from '../atoms/RecordName';
import { useSheetSwipe } from './sheet-swipe.hook';
import { isSwipeClosable } from './sheet-swipe.utils';
import { SHEET_BODY_CLASS, type SheetVariantProps, sheetVariants } from './sheet.variants';

export interface SheetProps extends SheetVariantProps {
  readonly title: ReactNode;
  readonly label: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly headerExtra?: ReactNode;
  readonly subheader?: ReactNode;
  readonly footer?: ReactNode;
  readonly isFooterHiddenWhileTyping?: boolean;
  readonly isDismissible?: boolean;
  readonly isTitleARecordName?: boolean;
  readonly isTextViewer?: boolean;
  readonly onSubmit?: (event: SyntheticEvent<HTMLFormElement>) => void;
  readonly isCloseDisabled?: boolean;
  readonly role?: 'dialog' | 'alertdialog';
}

const FOOTER_CLASS =
  'flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-rule px-4 pt-3 ' +
  'pb-[max(16px,env(safe-area-inset-bottom))] ' +
  'cramped-room:group-has-[[data-scrolls-when-cramped]]/dialog:sticky ' +
  'cramped-room:group-has-[[data-scrolls-when-cramped]]/dialog:bottom-0 ' +
  'cramped-room:group-has-[[data-scrolls-when-cramped]]/dialog:bg-raised';
const SCRIM_CLASS =
  'pinned inset-0 z-50 flex flex-col bg-scrim ' +
  'pt-[calc(var(--top-inset)+var(--failure-notice-height,0px))]';
const DIALOG_CLASS =
  'group/dialog flex min-h-0 flex-auto flex-col outline-none ' +
  'cramped-room:has-[[data-scrolls-when-cramped]]:overflow-y-auto';
const TOOL_TITLE_CLASS = 'font-sans text-heading text-ink';
const RECORD_TITLE_CLASS_BY_SIZE: Readonly<Record<TitleSize, string>> = {
  regular: 'font-display text-title text-ink',
  long: 'font-display text-body leading-tight font-medium text-ink sm:text-title',
  longest: 'font-display text-meta text-ink sm:text-title',
};

// @FollowsBlueprint molecule-dialog-form
export function Sheet({
  title,
  label,
  onClose,
  children,
  headerExtra,
  subheader,
  footer,
  isFooterHiddenWhileTyping = false,
  size,
  isDismissible = true,
  isTitleARecordName = false,
  isTextViewer = false,
  onSubmit,
  isCloseDisabled = false,
  role = 'dialog',
}: SheetProps): JSX.Element {
  const { t } = useTranslation();
  const isClosable = isSwipeClosable({ isDismissible, isCloseDisabled });
  const swipe = useSheetSwipe(isClosable, onClose);
  const content = (
    <>
      <div
        data-sheet-body
        data-text-viewer={isTextViewer ? true : undefined}
        className={SHEET_BODY_CLASS}
      >
        {children}
      </div>
      {footer === undefined ? null : (
        <footer
          className={composeClassName(
            FOOTER_CLASS,
            isFooterHiddenWhileTyping ? 'while-typing:hidden' : null,
          )}
        >
          {footer}
        </footer>
      )}
    </>
  );
  return (
    <ModalOverlay
      isOpen
      isDismissable={isClosable}
      isKeyboardDismissDisabled={isCloseDisabled}
      onOpenChange={onClose}
      className={SCRIM_CLASS}
    >
      <Modal data-sheet className={sheetVariants({ size })}>
        <Dialog ref={keepFocusInside} role={role} aria-label={label} className={DIALOG_CLASS}>
          <div data-sheet-grab className="shrink-0 touch-none" {...swipe}>
            {isClosable ? (
              <div
                data-sheet-grabber
                aria-hidden="true"
                className="mx-auto mt-2 h-1 w-9 rounded-pill bg-rule-strong lg:hidden"
              />
            ) : null}
            <header className="flex items-center gap-2 py-1 pr-2 pl-4">
              <h2
                className={composeClassName(
                  'm-0 min-w-0 flex-auto',
                  isTitleARecordName
                    ? RECORD_TITLE_CLASS_BY_SIZE[selectTitleSize(label)]
                    : TOOL_TITLE_CLASS,
                )}
              >
                {isTitleARecordName && typeof title === 'string' ? (
                  <RecordName name={title} />
                ) : (
                  title
                )}
              </h2>
              {headerExtra}
              <IconButton
                data-sheet-close
                icon="close"
                label={t('common.close')}
                disabled={isCloseDisabled}
                onClick={onClose}
              />
            </header>
          </div>
          {subheader === undefined ? null : <div className="shrink-0 px-4 pb-2">{subheader}</div>}
          {onSubmit === undefined ? (
            content
          ) : (
            <form className="flex min-h-0 flex-auto flex-col" onSubmit={onSubmit}>
              {content}
            </form>
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
