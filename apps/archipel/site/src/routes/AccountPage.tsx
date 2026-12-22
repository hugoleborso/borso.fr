import { AccountScreen } from '@site/components/organisms/account/AccountScreen';
import { goBack, replaceWith } from '@site/lib/navigation.store';

interface AccountPageProps {
  readonly search: string;
}

// @FollowsBlueprint route-one-screen-at-a-time
export function AccountPage({ search }: AccountPageProps) {
  return (
    <AccountScreen
      search={search}
      onBack={() => goBack({ name: 'settings' })}
      onLeaveLink={() => replaceWith({ name: 'account', search: '' })}
    />
  );
}
