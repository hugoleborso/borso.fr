import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '../atoms/Card';
import { SectionTitle } from '../atoms/SectionTitle';
import { QueryState } from '../molecules/QueryState';
import { useToday } from '../../lib/queries/today.queries';
import { ScanStatus } from './ScanStatus';

// @FollowsBlueprint organism-query-owning
export function ScanSettings(): JSX.Element {
  const { t } = useTranslation();
  const today = useToday();
  return (
    <Card className="py-(--room)">
      <SectionTitle
        trailing={
          today.data === undefined && today.isError ? (
            <QueryState layout="stacked" isPending={false} onRetry={() => void today.refetch()} />
          ) : (
            <ScanStatus lastRuns={today.data?.lastRuns ?? null} />
          )
        }
      >
        {t('settings.scan.title')}
      </SectionTitle>
    </Card>
  );
}
