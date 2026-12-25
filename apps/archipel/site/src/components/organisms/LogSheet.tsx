import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { LogView, type LogViewProps } from '@site/components/organisms/LogView';
import { useTranslation } from 'react-i18next';

interface LogSheetProps extends Omit<LogViewProps, 'pinned'> {
  readonly onDismiss: () => void;
}

// @FollowsBlueprint organism-presentational
export function LogSheet({
  entries,
  reactions,
  ownColour,
  seatOf,
  sentenceOf,
  onDismiss,
}: LogSheetProps) {
  const { t } = useTranslation('log');
  return (
    <SheetPanel dim="medium" label={t('title')} onDismiss={onDismiss}>
      <LogView
        entries={entries}
        pinned={null}
        reactions={reactions}
        ownColour={ownColour}
        seatOf={seatOf}
        sentenceOf={sentenceOf}
        onDismiss={onDismiss}
      />
    </SheetPanel>
  );
}
