import { GroupScreen } from '@site/components/organisms/groups/GroupScreen';
import { GroupsScreen } from '@site/components/organisms/groups/GroupsScreen';
import { goBack, navigateTo, replaceWith } from '@site/lib/navigation.store';

interface GroupsPageProps {
  readonly groupId: string | null;
}

// @FollowsBlueprint route-one-screen-at-a-time
export function GroupsPage({ groupId }: GroupsPageProps) {
  if (groupId === null) {
    return (
      <GroupsScreen
        onBack={() => goBack({ name: 'home' })}
        onOpenGroup={(id) => navigateTo({ name: 'group', groupId: id })}
      />
    );
  }
  return (
    <GroupScreen
      groupId={groupId}
      onBack={() => goBack({ name: 'groups' })}
      onHome={() => navigateTo({ name: 'home' })}
      onOpenGame={(code) => navigateTo({ name: 'game', code })}
      onOpenSummary={(code) => navigateTo({ name: 'game-summary', code })}
      onOpenReplay={(code) => navigateTo({ name: 'replay', code })}
      onLeft={() => replaceWith({ name: 'groups' })}
    />
  );
}
