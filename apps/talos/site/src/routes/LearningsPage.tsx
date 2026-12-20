import type { JSX } from 'react';
import { ProposalBoard } from '../components/organisms/ProposalBoard';

// @FollowsBlueprint route-list-page
export function LearningsPage(): JSX.Element {
  return <ProposalBoard initialView="learnings" />;
}
