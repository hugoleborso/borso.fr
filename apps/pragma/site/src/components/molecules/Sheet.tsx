import type { JSX, ReactNode, SyntheticEvent } from 'react';
import { Dialog, Modal, ModalOverlay } from 'react-aria-components';
import { useTranslation } from 'react-i18next';
import { holdFocusOnAttach } from '../../lib/modal-dialog.adapter';
import { selectTitleSize, type TitleSize } from '../../lib/title-size.utils';
import { composeClassName } from '../atoms/class-name.utils';
import { IconButton } from '../atoms/IconButton';
import { useSheetSwipe } from './sheet-swipe.hook';
import { SHEET_BODY_CLASS, type SheetVariantProps, sheetVariants } from './sheet.variants';

type SheetName =
  | { readonly title: string; readonly label?: string }
  | { readonly title: ReactNode; readonly label: string };

interface SheetFrameProps extends SheetVariantProps {
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly headerExtra?: ReactNode;
  readonly subheader?: ReactNode;
  readonly footer?: ReactNode;
  readonly failure?: string | null;
  readonly isFooterHiddenWhileTyping?: boolean;
  readonly isDismissible?: boolean;
  readonly isTitleARecordName?: boolean;
  readonly isTextViewer?: boolean;
  readonly onSubmit?: (event: SyntheticEvent<HTMLFormElement>) => void;
  readonly isCloseDisabled?: boolean;
  readonly role?: 'dialog' | 'alertdialog';
}

export type SheetProps = SheetName & SheetFrameProps;

const FOOTER_CLASS =
  'flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-rule px-4 pt-3 ' +
  'pb-[max(16px,env(safe-area-inset-bottom))]';
const SCRIM_CLASS = 'fixed inset-0 z-50 flex flex-col bg-scrim ' + 'pt-[env(safe-area-inset-top)]';
const TOOL_TITLE_CLASS = 'font-sans text-heading text-ink';
const RECORD_TITLE_CLASS_BY_SIZE: Readonly<Record<TitleSize, string>> = {
  regular: 'font-display text-title text-ink',
  long: 'font-display text-body leading-tight font-medium text-ink sm:text-title',
  longest: 'font-display text-meta text-ink sm:text-title',
};

// @FollowsBlueprint molecule-dialog-form
export function Sheet({
  title,
  label = typeof title === 'string' ? title : '',
  onClose,
  children,
  headerExtra,
  subheader,
  footer,
  failure = null,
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
  const isSwipeClosable = isDismissible && !isCloseDisabled;
  const swipe = useSheetSwipe(isSwipeClosable, onClose);
  const content = (
    <>
      <div
        data-sheet-body
        data-scrolls={isTextViewer ? 'text' : 'short-phone'}
        className={SHEET_BODY_CLASS}
      >
        {children}
      </div>
      {failure === null ? null : (
        <p className="m-0 shrink-0 px-4 pb-1 text-meta text-danger" role="alert">
          {failure}
        </p>
      )}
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
      isDismissable={isSwipeClosable}
      isKeyboardDismissDisabled={isCloseDisabled}
      onOpenChange={onClose}
      className={SCRIM_CLASS}
    >
      <Modal data-sheet className={sheetVariants({ size })}>
        <Dialog
          ref={holdFocusOnAttach}
          role={role}
          aria-label={label}
          className="flex min-h-0 flex-auto flex-col outline-none"
        >
          <div data-sheet-grab className="shrink-0 touch-none" {...swipe}>
            {isSwipeClosable ? (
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
                {title}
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
