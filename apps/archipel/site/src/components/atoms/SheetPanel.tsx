import type { ReactNode } from 'react';

interface SheetPanelProps {
  readonly children: ReactNode;
  readonly label: string;
  readonly onDismiss?: () => void;
}

// @FollowsBlueprint atom-plain
export function SheetPanel({ children, label, onDismiss }: SheetPanelProps) {
  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-end">
      <button
        type="button"
        aria-label={label}
        className="absolute inset-0 bg-black/25"
        onClick={onDismiss}
        tabIndex={-1}
      />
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
