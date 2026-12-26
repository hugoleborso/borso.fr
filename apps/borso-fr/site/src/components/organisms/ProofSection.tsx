import type { ComponentType } from 'react';
import { buildProofKey, type ProofSectionKind } from '../../labours/labours.core';
import type { Challenge, Proof } from '../../labours/labours.types';
import { ProofChip } from '../molecules/ProofChip';
import { ProofMedia } from '../molecules/ProofMedia';

const SECTION_CLASS_NAME: Readonly<Record<ProofSectionKind, string>> = {
  media: 'm-0 mt-2 max-labours-stack:shorter:mt-1 flex list-none flex-wrap gap-2 p-0',
  chip: 'm-0 mt-2 max-labours-stack:shorter:mt-1 flex list-none flex-wrap gap-1.5 p-0',
};

const PROOF_COMPONENT: Readonly<Record<ProofSectionKind, ComponentType<{ proof: Proof }>>> = {
  media: ProofMedia,
  chip: ProofChip,
};

interface ProofSectionProps {
  challenge: Challenge;
  kind: ProofSectionKind;
  proofs: readonly Proof[];
}

// @FollowsBlueprint organism-table-dispatch
export function ProofSection({ challenge, kind, proofs }: ProofSectionProps) {
  const ProofItem = PROOF_COMPONENT[kind];
  return (
    <ul className={SECTION_CLASS_NAME[kind]}>
      {proofs.map((proof) => (
        <li key={buildProofKey(challenge, proof)}>
          <ProofItem proof={proof} />
        </li>
      ))}
    </ul>
  );
}
