import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { openAsModalDialog } from '../../lib/modal-dialog.adapter';

export interface SheetProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/**
 * @Blueprint atom-marked-sheet
 * @BlueprintName Sheet That Does Not Scroll
 * @BlueprintUsage Use for the panel that slides over a screen, holding a form, one list or a short choice.
 * @BlueprintDescription The dialog hides its own overflow, because a browser lets every `dialog` scroll by default, and its body carries `data-scrolls="short-phone"`, which the shared style sheet scrolls under 667 pixels high and never above. The body is a flex column, so a ScrollList inside shrinks and scrolls while the title and the buttons keep their place. A content that does not fit fails the screen walk: tighten it, split it into tabs or move its list into a ScrollList.
 */
export function Sheet({ title, onClose, children }: SheetProps) {
  const { t } = useTranslation();
  return (
    <dialog
      ref={openAsModalDialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-0 h-dvh max-h-none overflow-hidden w-full max-w-none flex-col justify-end bg-scrim p-0 text-text backdrop:bg-transparent open:flex"
    >
      <div
        data-scrolls="short-phone"
        className="mx-auto flex max-h-[90dvh] w-full max-w-lg flex-col gap-4 rounded-t-sheet px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] border-t border-outline bg-panel"
      >
        {children}
      </div>
      <button
        type="button"
        aria-label={t('common.close')}
        tabIndex={-1}
        onClick={onClose}
        className="order-first min-h-0 flex-1 cursor-default"
      />
    </dialog>
  );
}
