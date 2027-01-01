import type { ProofAccess } from '@domain/competition.types';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';

export interface ProofFacts {
  readonly memberId: string;
  readonly proofKey: string | null;
  readonly isProofAdminsOnly: boolean;
}

export interface SuccessViewer {
  readonly viewerId: string;
  readonly isViewerAdmin: boolean;
}

export function isAuthorOrAdmin(
  success: Pick<ProofFacts, 'memberId'>,
  viewer: SuccessViewer,
): boolean {
  return viewer.isViewerAdmin || success.memberId === viewer.viewerId;
}

// @FollowsBlueprint core-decision
export function selectProofAccess(success: ProofFacts, viewer: SuccessViewer): ProofAccess {
  if (success.proofKey === null) return 'none';
  if (!success.isProofAdminsOnly || isAuthorOrAdmin(success, viewer)) return 'visible';
  return 'admins-only';
}

export function getReadableProofKey(success: ProofFacts, viewer: SuccessViewer): string {
  if (success.proofKey === null) throw new CompetitionRefusalError('photo-not-found');
  if (selectProofAccess(success, viewer) === 'admins-only') {
    throw new CompetitionRefusalError('proof-private');
  }
  return success.proofKey;
}

interface DeclaredProof {
  readonly proofKey?: string | undefined;
  readonly isProofAdminsOnly: boolean;
}

export function selectStoredProof({
  proofKey,
  isProofAdminsOnly,
}: DeclaredProof): Pick<ProofFacts, 'proofKey' | 'isProofAdminsOnly'> {
  if (proofKey === undefined) return { proofKey: null, isProofAdminsOnly: false };
  return { proofKey, isProofAdminsOnly };
}
