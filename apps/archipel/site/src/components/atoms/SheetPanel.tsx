import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface SheetPanelProps {
  readonly children: ReactNode;
  readonly label: string;
  readonly onDismiss?: () => void;
}

// @FollowsBlueprint atom-plain
export function SheetPanel({ children, label, onDismiss }: SheetPanelProps) {
  const { t } = useTranslation('common');

  // eslint-disable-next-line borso/no-use-effect -- synchronises with an external system: the document's keyboard, whose Escape closes the open sheet wherever the focus is, and the listener has to go with the sheet
  useEffect(() => {
    if (onDismiss === undefined) return undefined;
    const closeOnEscape = (event: KeyboardEvent) => {
      const isEscape = event.key === 'Escape';
      if (isEscape) onDismiss();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [onDismiss]);

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-end">
      {onDismiss === undefined ? (
        <span aria-hidden className="absolute inset-0 bg-black/25" />
      ) : (
        <button
          type="button"
          aria-label={t('sheet.close')}
          className="absolute inset-0 bg-black/25"
          onClick={onDismiss}
          tabIndex={-1}
        />
      )}
      <section
        role="dialog"
        aria-label={label}
        className="bg-parchment shadow-sheet animate-sheet-up relative flex max-h-[85%] flex-col gap-3 overflow-y-auto rounded-t-2xl px-3 pt-2 pb-safe"
      >
        <span className="bg-parchment-edge/40 mx-auto h-1 w-12 shrink-0 rounded-full" />
        {children}
        <span className="h-2 shrink-0" />
      </section>
    </div>
  );
}
