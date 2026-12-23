import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { useSignOut } from '../../lib/queries/auth';
import { Icon } from '../atoms/Icon';
import { NAVIGATION_ITEM_CLASS } from './navigation-styles';

const ICON_SIZE_PX = 14;

// @FollowsBlueprint organism-query-owning
export function OrganiserSignOutButton() {
  const { t } = useTranslation();
  const signOut = useSignOut();
  return (
    <button
      type="button"
      className={clsx(
        NAVIGATION_ITEM_CLASS,
        'flex-col border-dashed lg:ml-auto lg:flex-row lg:gap-1.5',
      )}
      disabled={signOut.isPending}
      onClick={() => {
        signOut.mutate();
      }}
    >
      <Icon name="lock" size={ICON_SIZE_PX} />
      {t(signOut.isPending ? 'admin.organiser-bar.locking' : 'admin.organiser-bar.lock')}
    </button>
  );
}
