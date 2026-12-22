import { CreateRulesScreen } from '@site/components/organisms/CreateRulesScreen';
import { CreateSeatsScreen } from '@site/components/organisms/CreateSeatsScreen';

interface CreatePageProps {
  readonly step: 'rules' | 'seats';
}

// @FollowsBlueprint route-one-screen-at-a-time
export function CreatePage({ step }: CreatePageProps) {
  if (step === 'rules') return <CreateRulesScreen />;
  return <CreateSeatsScreen />;
}
