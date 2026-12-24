import { type JSX, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '../atoms/BottomSheet';
import { ScrollingList } from '../atoms/ScrollingList';
import { HistoryButton } from '../molecules/HistoryButton';

export interface DraftHistoryProps {
  readonly count: number;
  readonly children: ReactNode;
}

// @FollowsBlueprint organism-presentational
export function DraftHistory({ count, children }: DraftHistoryProps): JSX.Element | null {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  if (count === 0) return null;
  const label = t('drafts.history', { count });
  return (
    <>
      <HistoryButton label={label} count={count} onOpen={() => setIsOpen(true)} />
      {isOpen ? (
        <BottomSheet title={label} closeLabel={t('common.close')} onClose={() => setIsOpen(false)}>
          <ScrollingList>{children}</ScrollingList>
        </BottomSheet>
      ) : null}
    </>
  );
}
