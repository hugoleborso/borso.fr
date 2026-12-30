/** @Feature successes */

import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { getPortraitAddress, getProofAddress } from '../../lib/api.client';
import type { Success } from '../../lib/queries/successes.queries';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { Portrait } from '../atoms/Portrait';
import { Sheet } from '../molecules/Sheet';
import { selectRefusalStep } from './refuse-success-form.core';
import { RefuseSuccessForm } from './RefuseSuccessForm';
import { FittedName } from '../atoms/FittedName';

interface ProofSheetProps {
  readonly success: Success;
  readonly canRefuse: boolean;
  readonly isRefusing: boolean;
  readonly onRefuse: (successId: string) => void;
  readonly onClose: () => void;
}

// @FollowsBlueprint organism-presentational
export function ProofSheet({ success, canRefuse, isRefusing, onRefuse, onClose }: ProofSheetProps) {
  const { t } = useTranslation();
  const { id, task, declaredBy, points } = success;
  const { memberId, pseudo, photoVersion } = declaredBy;
  const hasPhoto = success.proof === 'visible';
  const refusalStep = selectRefusalStep(canRefuse, isRefusing);
  const isRefusalOffered = refusalStep === 'offered';
  const isReasonAsked = refusalStep === 'asked';
  return (
    <Sheet title={task.title} width={hasPhoto ? 'photo' : 'form'} onClose={onClose}>
      {hasPhoto ? (
        <img
          src={getProofAddress(id)}
          alt={t('feed.photo', { pseudo })}
          className={clsx(
            '-mx-5 mt-[calc(var(--sheet-top)*-1)] min-h-[calc(6.5rem-var(--window-shortage)*0.3)] w-[calc(100%+2.5rem)] max-w-none shrink bg-ink object-contain',
            isRefusing ? 'max-h-[26dvh] lg:max-h-[40dvh]' : 'max-h-[54dvh] lg:max-h-[62dvh]',
          )}
        />
      ) : null}
      <div className="flex shrink-0 flex-wrap items-center gap-3 lg:flex-nowrap">
        <Portrait
          pseudo={pseudo}
          photoAddress={getPortraitAddress({ id: memberId, photoVersion })}
        />
        <FittedName className="flex-1 text-[1.0625rem] font-bold">{pseudo}</FittedName>
        <span className="font-display text-3xl">{points}</span>
        {isRefusalOffered ? (
          <span className="grid basis-full lg:basis-auto">
            <Button
              variant="quiet"
              onClick={() => {
                onRefuse(id);
              }}
            >
              <Icon name="refuse" className="size-5" />
              {t('feed.refuse')}
            </Button>
          </span>
        ) : null}
      </div>
      {isReasonAsked ? <RefuseSuccessForm successId={id} onRefused={onClose} /> : null}
    </Sheet>
  );
}
