import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { selectKindLabelKey } from '../../labours/labours-appearance.core';
import { listChallengeNoteKeys, listProofSections } from '../../labours/labours.core';
import type { Challenge } from '../../labours/labours.types';
import { ChallengeStatusTag } from '../molecules/ChallengeStatusTag';
import { ProofSection } from './ProofSection';

const ROW_CLASS_NAME = 'grid grid-cols-[28px_minmax(0,1fr)] gap-3 labours-stack:gap-5';
const META_ROW_CLASS_NAME = 'flex flex-wrap items-center gap-2.5';

const META_ROW_MARGIN: Readonly<Record<`${boolean}`, string>> = {
  true: 'mb-2.5 max-labours-stack:shorter:mb-1',
  false: 'mb-0',
};
const ROW_RULE: Readonly<Record<`${boolean}`, string>> = {
  true: 'border-b-0 pb-0',
  false: 'border-b border-dashed border-labours-dash-rule pb-4 max-labours-stack:shorter:pb-2',
};

interface ChallengeRowProps {
  challenge: Challenge;
  position: number;
  isLastRow: boolean;
}

// @FollowsBlueprint organism-presentational
export function ChallengeRow({ challenge, position, isLastRow }: ChallengeRowProps) {
  const { t } = useTranslation();
  const noteKeys = listChallengeNoteKeys(challenge);
  const hasNote = noteKeys.length > 0;

  return (
    <li className={clsx(ROW_CLASS_NAME, ROW_RULE[`${isLastRow}`])}>
      <div className="font-labours-serif text-[26px] max-labours-stack:shorter:text-[22px] leading-none text-labours-accent italic labours-stack:text-[32px]">
        {position}.
      </div>
      <div>
        <div className="mb-1.5 max-labours-stack:shorter:mb-1 font-labours-serif text-[22px] max-labours-stack:shorter:text-[19px] leading-[1.15] tracking-[-0.01em] text-labours-ink labours-stack:text-[26px]">
          {t(challenge.titleKey)}
        </div>
        <div className={clsx(META_ROW_CLASS_NAME, META_ROW_MARGIN[`${hasNote}`])}>
          <ChallengeStatusTag status={challenge.status} size="regular" />
          <span className="font-labours-sans text-[11px] tracking-[0.12em] text-labours-muted uppercase">
            {t(selectKindLabelKey(challenge.kind))}
          </span>
        </div>
        {noteKeys.map((noteKey) => (
          <div
            key={noteKey}
            className="mb-2.5 max-labours-stack:shorter:mb-1 font-labours-serif text-[17px] max-labours-stack:shorter:text-[16px] leading-[1.4] max-labours-stack:shorter:leading-[1.25] text-labours-note-ink italic"
          >
            {t('twelve-labours.featured.note', { note: t(noteKey) })}
          </div>
        ))}
        {listProofSections(challenge).map((section) => (
          <ProofSection
            key={section.kind}
            challenge={challenge}
            kind={section.kind}
            proofs={section.proofs}
          />
        ))}
      </div>
    </li>
  );
}
