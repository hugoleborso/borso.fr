import { LegalTextViewer } from '../components/organisms/LegalTextViewer';
import { navigate } from '../lib/navigation';

const HOME_PATH = '/';

// @FollowsBlueprint route-list-page
export function WaiverPage() {
  return (
    <LegalTextViewer
      document="waiver"
      onClose={() => {
        navigate(HOME_PATH);
      }}
    />
  );
}
