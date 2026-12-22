import { PageShell } from '@site/components/atoms/PageShell';
import { TableButton } from '@site/components/atoms/TableButton';
import { ScreenHeader } from '@site/components/molecules/ScreenHeader';
import { useGameStatistics, useReplaySource } from '@site/lib/history/history.queries';
import { useTranslation } from 'react-i18next';
import { ReplayPlayer } from './ReplayPlayer';

interface ReplayScreenProps {
  readonly code: string;
  readonly onBack: () => void;
}

// @FollowsBlueprint organism-query-owning
export function ReplayScreen({ code, onBack }: ReplayScreenProps) {
  const { t } = useTranslation('replay');
  const source = useReplaySource(code);
  const statistics = useGameStatistics(code);
  if (source.isSuccess && statistics.isSuccess) {
    return (
      <ReplayPlayer
        source={source.data}
        seats={statistics.data.seats}
        keyRevisions={statistics.data.statistics.keyMoments.map((moment) => moment.revision)}
        onBack={onBack}
      />
    );
  }
  const hasFailed = source.isError || statistics.isError;
  return (
    <PageShell>
      <ScreenHeader title={t('title')} backLabel={t('back')} onBack={onBack} />
      {hasFailed ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-2 py-8 text-center text-balance"
        >
          <p>{t('failed')}</p>
          <TableButton
            tone="paper"
            size="bar"
            onPress={() => {
              void source.refetch();
              void statistics.refetch();
            }}
          >
            {t('retry')}
          </TableButton>
        </div>
      ) : (
        <p className="text-ink-soft py-8 text-center" aria-busy="true">
          {t('loading')}
        </p>
      )}
    </PageShell>
  );
}
