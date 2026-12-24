import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { openAsModalDialog } from '../../lib/modal-dialog.adapter';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';

const SCROLLING_BODY = 'flex-auto gap-4 overflow-y-auto overscroll-contain px-5 pt-5 pb-safe';

const LOOK_BY_WIDTH = {
  form: { panel: 'max-h-[88dvh] max-w-lg lg:h-fit', body: SCROLLING_BODY },
  photo: { panel: 'max-h-[88dvh] max-w-lg lg:h-fit lg:max-w-5xl', body: SCROLLING_BODY },
  board: {
    panel: 'h-[94dvh] max-w-7xl lg:h-[88dvh]',
    body: 'flex-1 basis-0 pb-[env(safe-area-inset-bottom)]',
  },
} as const;

interface SheetProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly width?: keyof typeof LOOK_BY_WIDTH;
  readonly children: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function Sheet({ title, onClose, width = 'form', children }: SheetProps) {
  const { t } = useTranslation();
  const { panel, body } = LOOK_BY_WIDTH[width];
  return (
    <dialog
      ref={openAsModalDialog}
      aria-label={title}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-transparent"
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
        className="absolute inset-0 size-full cursor-default bg-scrim"
      />
      <div
        className={clsx(
          'absolute inset-x-0 bottom-0 mx-auto flex w-full flex-col bg-paper motion-safe:animate-sheet-up lg:inset-y-0 lg:my-auto',
          panel,
        )}
      >
        <header className="flex items-start gap-2 bg-butter py-2 pr-2 pl-5">
          <h2 className="min-w-0 flex-auto self-center font-display text-2xl leading-tight wrap-break-word">
            {title}
          </h2>
          <Button
            variant="bare"
            size="icon"
            aria-label={t('common.close')}
            title={t('common.close')}
            onClick={onClose}
          >
            <Icon name="close" />
          </Button>
        </header>
        <div className={clsx('flex min-h-0 flex-col', body)}>{children}</div>
      </div>
    </dialog>
  );
}
