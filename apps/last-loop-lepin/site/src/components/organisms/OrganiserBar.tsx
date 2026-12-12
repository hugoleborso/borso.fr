import { useTranslation } from 'react-i18next';
import { useSignOut } from '../../lib/queries/auth';
import { Icon } from '../atoms/Icon';

// @FollowsBlueprint organism-query-owning
export function OrganiserBar() {
  const { t } = useTranslation();
  const signOut = useSignOut();
  return (
    <div className="flex items-center justify-between">
      <span className="font-mono text-[12px] font-semibold uppercase tracking-[2px]">
        {t('admin.organiser-bar.title')}
      </span>
      <button
        type="button"
        className="flex min-h-11 items-center gap-1.5 font-mono text-[12px] uppercase text-ink disabled:opacity-60"
        disabled={signOut.isPending}
        onClick={() => {
          signOut.mutate();
        }}
      >
        <Icon name="lock" />
        {t(signOut.isPending ? 'admin.organiser-bar.locking' : 'admin.organiser-bar.lock')}
      </button>
    </div>
  );
}
