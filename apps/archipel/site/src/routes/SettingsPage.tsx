import { SettingsScreen } from '@site/components/organisms/SettingsScreen';
import { goBack, navigateTo } from '@site/lib/navigation.store';

// @FollowsBlueprint route-one-screen-at-a-time
export function SettingsPage() {
  return (
    <SettingsScreen
      onBack={() => goBack({ name: 'home' })}
      onOpenAccount={() => navigateTo({ name: 'account', search: '' })}
    />
  );
}
