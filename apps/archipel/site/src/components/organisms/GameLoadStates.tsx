import { GameIcon } from '@site/components/atoms/GameIcon';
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
    <div className="flex h-full flex-col items-center justify-center gap-4 p-4">
      <GameIcon concept="refusal.spot-not-legal" size={48} className="text-on-dark" />
      <p className="text-on-dark text-center text-lg">{t('missing')}</p>
      <TableButton tone="primary" size="wide" onPress={() => navigateTo({ name: 'home' })}>
        <GameIcon concept="ui.home" size={22} />
        {t('home')}
      </TableButton>
    </div>
  );
}
