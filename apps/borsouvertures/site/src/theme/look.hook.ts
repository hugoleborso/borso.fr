import { useAppState } from '@/state/appState';
import type { LookId } from './looks.utils';

// @FollowsBlueprint hook-external-store
export function useLook(): { lookId: LookId } {
  const { lookId } = useAppState();
  return { lookId };
}
