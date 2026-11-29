import type { JSX } from 'react';
import { useLocation } from 'react-router-dom';
import { ConsentPanel } from '../components/organisms/ConsentPanel';

// @FollowsBlueprint route-detail-page
export function ConsentPage(): JSX.Element {
  const location = useLocation();
  return (
    <main className="min-h-dvh flex items-center justify-center px-4 py-10 bg-bg">
      <ConsentPanel search={location.search} />
    </main>
  );
}
