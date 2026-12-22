import { GameIcon } from '@site/components/atoms/GameIcon';
import { PageShell } from '@site/components/atoms/PageShell';
import { TableButton } from '@site/components/atoms/TableButton';
import { replaceWith } from '@site/lib/navigation.store';
import { Link2Off } from 'lucide-react';
import { useTranslation } from 'react-i18next';

// @FollowsBlueprint organism-presentational
export function NotFoundScreen() {
  const { t } = useTranslation('common');
  return (
    <PageShell>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-2" role="alert">
        <Link2Off aria-hidden="true" className="text-ink-soft size-12" />
        <p className="font-display text-ink text-center text-lg text-balance">
          {t('notFound.message')}
        </p>
      </div>
      <TableButton tone="primary" size="action" onPress={() => replaceWith({ name: 'home' })}>
        <GameIcon concept="ui.home" size={22} />
        {t('notFound.home')}
      </TableButton>
    </PageShell>
  );
}
