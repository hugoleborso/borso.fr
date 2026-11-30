import type { JSX } from 'react';
import { useLocation } from 'react-router-dom';
import { ConsentPanel } from '../components/organisms/ConsentPanel';

// @FollowsBlueprint route-detail-page
export function ConsentPage(): JSX.Element {
  const location = useLocation();
  return <ConsentPanel search={location.search} />;
}
