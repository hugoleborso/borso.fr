import { describe, expect, it } from 'vitest';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import {
  getReadableProofKey,
  isAuthorOrAdmin,
  type ProofFacts,
  selectProofAccess,
  selectStoredProof,
} from './proof-access.core';

const PROOF_KEY = 'proofs/member-1/one.jpg';
const STRANGER = { viewerId: 'member-2', isViewerAdmin: false };
const AUTHOR = { viewerId: 'member-1', isViewerAdmin: false };
const ADMIN = { viewerId: 'admin-1', isViewerAdmin: true };

const SHARED: ProofFacts = {
  memberId: 'member-1',
  proofKey: PROOF_KEY,
  isProofAdminsOnly: false,
};
const PRIVATE: ProofFacts = { ...SHARED, isProofAdminsOnly: true };
const WITHOUT_PROOF: ProofFacts = { ...SHARED, proofKey: null };

// @FollowsBlueprint test-pure-unit
describe('selectProofAccess', () => {
  it('shows a shared proof to everyone', () => {
    expect(selectProofAccess(SHARED, STRANGER)).toBe('visible');
  });

  it('shows a private proof to its author and to an admin, and only says it exists to others', () => {
    expect(selectProofAccess(PRIVATE, AUTHOR)).toBe('visible');
    expect(selectProofAccess(PRIVATE, ADMIN)).toBe('visible');
    expect(selectProofAccess(PRIVATE, STRANGER)).toBe('admins-only');
  });

  it('says when there is no proof', () => {
    expect(selectProofAccess(WITHOUT_PROOF, ADMIN)).toBe('none');
  });
});

describe('getReadableProofKey', () => {
  it('gives the photo to a reader who may see it', () => {
    expect(getReadableProofKey(PRIVATE, AUTHOR)).toBe(PROOF_KEY);
  });

  it('refuses a private proof to a stranger', () => {
    expect(() => getReadableProofKey(PRIVATE, STRANGER)).toThrow(
      new CompetitionRefusalError('proof-private'),
    );
  });

  it('says there is no photo when none was sent', () => {
    expect(() => getReadableProofKey(WITHOUT_PROOF, ADMIN)).toThrow(
      new CompetitionRefusalError('photo-not-found'),
    );
  });
});

describe('isAuthorOrAdmin', () => {
  it('is false for another member', () => {
    expect(isAuthorOrAdmin(SHARED, STRANGER)).toBe(false);
  });
});

describe('selectStoredProof', () => {
  it('keeps the photo with the readers its author chose', () => {
    expect(selectStoredProof({ proofKey: PROOF_KEY, isProofAdminsOnly: true })).toEqual({
      proofKey: PROOF_KEY,
      isProofAdminsOnly: true,
    });
    expect(selectStoredProof({ proofKey: PROOF_KEY, isProofAdminsOnly: false })).toEqual({
      proofKey: PROOF_KEY,
      isProofAdminsOnly: false,
    });
  });

  it('hides nothing from anybody when there is no photo', () => {
    expect(selectStoredProof({ isProofAdminsOnly: true })).toEqual({
      proofKey: null,
      isProofAdminsOnly: false,
    });
  });
});
