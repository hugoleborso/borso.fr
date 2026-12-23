import { EntranceForm } from '../components/organisms/EntranceForm';
import { EntranceLayout } from '../components/organisms/EntranceLayout';

interface EntrancePageProps {
  readonly onSignedUp: () => void;
}

// @FollowsBlueprint route-one-screen-at-a-time
export function EntrancePage({ onSignedUp }: EntrancePageProps) {
  return (
    <EntranceLayout>
      <EntranceForm onSignedUp={onSignedUp} />
    </EntranceLayout>
  );
}
