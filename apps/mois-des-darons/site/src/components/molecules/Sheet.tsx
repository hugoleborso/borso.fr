import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { openAsModalDialog } from '@borso/shared/modal-dialog/modal-dialog';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { selectTaskTitleFit, type TaskTitleFit } from '../atoms/task-title.core';

const SCROLLING_BODY = 'flex-auto overflow-y-auto overscroll-contain px-5 pb-safe';

const FITTED_PANEL = 'max-h-[calc(92dvh+var(--window-shortage)*0.2)] lg:h-fit';

const LOOK_BY_WIDTH = {
  form: { panel: `${FITTED_PANEL} max-w-lg`, body: SCROLLING_BODY },
  photo: { panel: `${FITTED_PANEL} max-w-lg lg:max-w-5xl`, body: SCROLLING_BODY },
  board: {
    panel: 'h-[94dvh] max-w-7xl lg:h-[88dvh]',
    body: 'flex-1 basis-0 pb-[env(safe-area-inset-bottom)]',
  },
} as const;

const CLASS_BY_TITLE_FIT: Readonly<Record<TaskTitleFit, string>> = {
  short: 'text-2xl leading-tight',
  long: 'text-[length:var(--long-title-size)] leading-tight',
};

const SPACING_CLASS = {
  regular: 'gap-(--form-gap) pt-(--sheet-top)',
  tight:
    'gap-4 pt-5 max-lg:[@media(height<48rem)]:gap-1.5 max-lg:[@media(height<48rem)]:pt-2 max-lg:[@media(height<48rem)]:[&_form]:gap-2 max-lg:[@media(height<48rem)]:[&_form_input]:py-0',
} as const;

interface SheetProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly width?: keyof typeof LOOK_BY_WIDTH;
  readonly titleLines?: 'all' | 'two';
  readonly spacing?: keyof typeof SPACING_CLASS;
  readonly isTextViewer?: boolean;
  readonly children: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function Sheet({
  title,
  onClose,
  width = 'form',
  titleLines = 'all',
  spacing = 'regular',
  isTextViewer = false,
  children,
}: SheetProps) {
  const { t } = useTranslation();
  const { panel, body } = LOOK_BY_WIDTH[width];
  return (
    <dialog
      ref={openAsModalDialog}
      aria-label={title}
      className="pinned inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-transparent"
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
          'absolute right-[env(safe-area-inset-right)] bottom-0 left-[env(safe-area-inset-left)] mx-auto flex flex-col bg-paper motion-safe:animate-sheet-up lg:inset-y-0 lg:my-auto',
          panel,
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
          className={clsx(
            'flex min-h-0 flex-col',
            body,
            width !== 'board' && SPACING_CLASS[spacing],
          )}
        >
          {children}
        </div>
      </div>
    </dialog>
  );
}
