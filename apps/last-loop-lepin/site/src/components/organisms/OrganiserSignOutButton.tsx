import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { Icon } from '../atoms/Icon';
import { NAVIGATION_ITEM_CLASS } from './navigation-styles';

const ICON_SIZE_PX = 14;

interface OrganiserSignOutButtonProps {
  readonly isPending: boolean;
  readonly onSignOut: () => void;
}

// @FollowsBlueprint organism-presentational
export function OrganiserSignOutButton({ isPending, onSignOut }: OrganiserSignOutButtonProps) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className={clsx(
        NAVIGATION_ITEM_CLASS,
        'flex-col border-dashed lg:ml-auto lg:flex-row lg:gap-1.5',
      )}
      disabled={isPending}
      onClick={onSignOut}
    >
      <Icon name="lock" size={ICON_SIZE_PX} />
      {t(isPending ? 'admin.lock.submitting' : 'admin.lock.submit')}
    </button>
  );
}
