import { LegalTextViewer } from '../components/organisms/LegalTextViewer';
import { navigate } from '../lib/navigation';

const HOME_PATH = '/';

// @FollowsBlueprint route-list-page
export function PrivacyPage() {
  return (
    <LegalTextViewer
      document="privacy"
      onClose={() => {
        navigate(HOME_PATH);
      }}
    />
  );
}
