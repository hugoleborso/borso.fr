import type { PlayerColour } from '@domain/game-settings.types';
import { GameIcon } from '@site/components/atoms/GameIcon';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';
import type { BarbarianState } from '@site/lib/cities-screen.core';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

interface BarbarianTrackProps {
  readonly barbarians: BarbarianState;
  readonly colour: PlayerColour | null;
}

// @FollowsBlueprint organism-presentational
export function BarbarianTrack({ barbarians, colour }: BarbarianTrackProps) {
  const { t } = useTranslation('cities');
  const steps = Array.from({ length: barbarians.length }, (_, step) => step);
  return (
    <div
      className="bg-parchment-light rounded-full shadow-tile flex h-8 short:h-7 shrink-0 items-center gap-1.5 px-3"
      role="img"
      aria-label={t('barbarians.label', {
        position: barbarians.position,
        length: barbarians.length,
        strength: barbarians.strength,
        defense: barbarians.defense,
      })}
      data-testid="barbarian-track"
    >
      <span className="flex flex-1 items-center justify-center gap-1">
        {steps.map((step) => {
          const isBarbarianStep = step === barbarians.position;
          return isBarbarianStep ? (
            <span
              key={step}
              className="bg-no text-on-dark flex h-6 w-6 items-center justify-center rounded-full"
            >
              <GameIcon concept="marker.barbarians" size={16} />
            </span>
          ) : (
            <span
              key={step}
              className={clsx('h-2.5 w-2.5 rounded-full', {
                'bg-no': step < barbarians.position,
                'border-no border-2': step > barbarians.position,
              })}
            />
          );
        })}
        <ConceptIcon concept="refusal.city-required" colour={colour} size={20} className="ml-0.5" />
      </span>
      <span className="flex items-center gap-0.5 text-sm">
        <GameIcon concept="marker.barbarians" size={16} className="text-no" />
        {barbarians.strength}
      </span>
      <span className="text-ink-soft">·</span>
      <span className="flex items-center gap-0.5 text-sm">
        <ConceptIcon concept="marker.defender" colour={colour} size={20} />
        {barbarians.defense}
      </span>
    </div>
  );
}
