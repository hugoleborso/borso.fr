import { GameIcon } from '@site/components/atoms/GameIcon';
import { PageShell } from '@site/components/atoms/PageShell';
import { TableButton } from '@site/components/atoms/TableButton';
import { navigateTo } from '@site/lib/navigation.store';
import { useTranslation } from 'react-i18next';

// @FollowsBlueprint organism-presentational
export function GameLoading() {
  const { t } = useTranslation('lobby');
  return (
    <div
      className="text-on-dark flex h-full items-center justify-center"
      role="status"
      aria-label={t('loading')}
    >
      <GameIcon concept="ui.waiting" size={40} className="animate-pulse" />
    </div>
  );
}

export function GameMissing() {
  const { t } = useTranslation('lobby');
  return (
    <PageShell>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-2">
        <GameIcon concept="refusal.spot-not-legal" size={48} className="text-ink-soft" />
        <p className="text-ink text-center text-lg font-medium text-balance">{t('missing')}</p>
      </div>
      <TableButton tone="primary" size="action" onPress={() => navigateTo({ name: 'home' })}>
        <GameIcon concept="ui.home" size={22} />
        {t('home')}
      </TableButton>
    </PageShell>
  );
}

interface GameUnreadProps {
  readonly onRetry: () => void;
}

export function GameUnread({ onRetry }: GameUnreadProps) {
  const { t } = useTranslation('replay');
  return (
    <PageShell>
      <div
        role="alert"
        className="flex flex-1 flex-col items-center justify-center gap-4 px-2 text-center text-balance"
      >
        <p className="text-ink text-lg font-medium">{t('failed')}</p>
        <TableButton tone="paper" size="bar" onPress={onRetry}>
          {t('retry')}
        </TableButton>
      </div>
      <TableButton tone="primary" size="action" onPress={() => navigateTo({ name: 'home' })}>
        <GameIcon concept="ui.home" size={22} />
        {t('home', { ns: 'lobby' })}
      </TableButton>
    </PageShell>
  );
}
