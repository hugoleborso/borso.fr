import { GameIcon } from '@site/components/atoms/GameIcon';
import type { BarbarianState } from '@site/lib/cities-screen.core';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

interface BarbarianTrackProps {
  readonly barbarians: BarbarianState;
}

// @FollowsBlueprint organism-presentational
export function BarbarianTrack({ barbarians }: BarbarianTrackProps) {
  const { t } = useTranslation('cities');
  const steps = Array.from({ length: barbarians.length }, (_, step) => step);
  return (
    <div
      className="bg-parchment-light rounded-panel shadow-panel flex h-8 shrink-0 items-center gap-1.5 px-2"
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
        <GameIcon concept="refusal.city-required" size={18} className="text-no ml-0.5" />
      </span>
      <span className="font-display flex items-center gap-0.5 text-sm">
        <GameIcon concept="marker.barbarians" size={16} className="text-no" />
        {barbarians.strength}
      </span>
      <span className="text-ink-soft">·</span>
      <span className="font-display flex items-center gap-0.5 text-sm">
        <GameIcon concept="marker.defender" size={16} className="text-yes" />
        {barbarians.defense}
      </span>
    </div>
  );
}
