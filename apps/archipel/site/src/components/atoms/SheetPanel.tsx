import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { type DimStrength, DismissLayer } from './DismissLayer';
import { GameIcon } from './GameIcon';
import { TableButton } from './TableButton';

interface SheetPanelProps {
  readonly children: ReactNode;
  readonly label: string;
  readonly dim: DimStrength;
  readonly isTitled?: boolean;
  readonly hasGrip?: boolean;
  readonly onDismiss?: () => void;
}

const CLOSE_ICON_SIZE = 22;

// @FollowsBlueprint atom-plain
export function SheetPanel({
  children,
  label,
  dim,
  isTitled = false,
  hasGrip = !isTitled,
  onDismiss,
}: SheetPanelProps) {
  const { t } = useTranslation('common');
  return (
    <div className="pinned inset-0 z-30 flex flex-col justify-end" data-sheet>
      <DismissLayer tone={dim} reach="screen" onDismiss={onDismiss ?? null} />
      <section
        role="dialog"
        aria-label={label}
        // eslint-disable-next-line borso/no-vertical-scroll-container -- holds a phone shorter than 667 px, where a sheet that fits at 375 by 667 would lose its last button
        className="bg-panel-face [--panel-edge:transparent] shadow-sheet animate-sheet-up relative flex max-h-[85%] short:max-h-[90%] with-offer:max-h-[95%] flex-col sm:mx-auto sm:w-full sm:max-w-(--sheet-width,28rem) gap-3 overflow-y-auto rounded-t-panel px-4 pt-2 pb-safe"
      >
        {isTitled ? (
          <div className="flex shrink-0 items-center justify-between">
            <h2 className="font-display text-2xl">{label}</h2>
            <TableButton
              tone="bare"
              size="square"
              className="-mr-2.5"
              label={t('sheet.close')}
              onPress={onDismiss}
            >
              <GameIcon concept="marker.refuse" size={CLOSE_ICON_SIZE} />
            </TableButton>
          </div>
        ) : null}
        {hasGrip ? <span className="bg-faint mx-auto h-1 w-12 shrink-0 rounded-full" /> : null}
        {children}
        <span className="h-2 shrink-0" />
      </section>
    </div>
  );
}
