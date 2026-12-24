import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { openAsModalDialog } from '../../lib/modal-dialog.adapter';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { selectTaskTitleFit, type TaskTitleFit } from '../atoms/task-title.core';

const WIDTH_CLASS = {
  form: 'max-w-lg',
  photo: 'max-w-lg lg:max-w-5xl',
} as const;

const CLASS_BY_TITLE_FIT: Readonly<Record<TaskTitleFit, string>> = {
  short: 'text-2xl leading-tight',
  long: 'text-xl leading-tight',
};

interface SheetProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly width?: keyof typeof WIDTH_CLASS;
  readonly titleLines?: 'all' | 'two';
  readonly isTextViewer?: boolean;
  readonly children: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function Sheet({
  title,
  onClose,
  width = 'form',
  titleLines = 'all',
  isTextViewer = false,
  children,
}: SheetProps) {
  const { t } = useTranslation();
  return (
    <dialog
      ref={openAsModalDialog}
      aria-label={title}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-transparent"
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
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
          'absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] w-full flex-col bg-paper motion-safe:animate-sheet-up lg:inset-y-0 lg:my-auto lg:h-fit',
          WIDTH_CLASS[width],
        )}
      >
        <header className="flex shrink-0 items-start gap-2 bg-butter py-2 pr-2 pl-5">
          <h2
            className={clsx(
              'min-w-0 flex-auto self-center font-display wrap-anywhere',
              CLASS_BY_TITLE_FIT[selectTaskTitleFit(title)],
              titleLines === 'two' ? 'line-clamp-2' : null,
            )}
          >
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
        <div
          data-text-viewer={isTextViewer ? '' : undefined}
          className="flex min-h-0 flex-auto flex-col gap-4 overflow-y-auto overscroll-contain px-5 pt-5 pb-safe"
        >
          {children}
        </div>
      </div>
    </dialog>
  );
}
