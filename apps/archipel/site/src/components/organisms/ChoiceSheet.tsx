import type { Action } from '@domain/action.types';
import { CardFace } from '@site/components/atoms/CardFace';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { SheetPanel } from '@site/components/atoms/SheetPanel';
import { CardHelp } from '@site/components/atoms/CardHelp';
import { IconButton } from '@site/components/molecules/IconButton';
import type { ChoiceOption } from '@site/lib/progress-decision.core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface ChoiceSheetProps {
  readonly title: string;
  readonly concept: IconConcept;
  readonly options: readonly ChoiceOption[];
  readonly labelOf: (option: ChoiceOption) => string;
  readonly helpOf: (option: ChoiceOption) => string | null;
  readonly onChoose: (action: Action) => void;
}

// @FollowsBlueprint organism-presentational
export function ChoiceSheet({
  title,
  concept,
  options,
  labelOf,
  helpOf,
  onChoose,
}: ChoiceSheetProps) {
  const { t } = useTranslation('game');
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const picked = options.find((option) => option.key === pickedKey) ?? null;
  const isExplained = options.some((option) => helpOf(option) !== null);
  const name = picked === null ? null : labelOf(picked);
  const sentence = picked === null ? null : helpOf(picked);
  return (
    <SheetPanel dim="medium" label={title}>
      <div className="flex items-center justify-center" aria-hidden="true">
        <GameIcon concept={concept} size={28} className="text-gold-deep" />
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {options.map((option) => {
          const isPicked = picked?.key === option.key;
          return (
            <button
              key={option.key}
              type="button"
              aria-label={labelOf(option)}
              aria-pressed={isPicked}
              onClick={() => setPickedKey(option.key)}
              className="pressable relative w-14"
              data-choice={option.key}
            >
              <CardFace
                colour={option.colour}
                isRaised={isPicked}
                isDimmed={picked !== null && !isPicked}
                className="h-16 w-full"
              >
                <GameIcon concept={option.concept} size={28} />
              </CardFace>
            </button>
          );
        })}
      </div>
      {isExplained ? <CardHelp name={name} sentence={sentence} /> : null}
      <div className="flex items-center gap-2">
        <span className="flex-1" />
        <IconButton
          concept="marker.accept"
          label={t('confirm')}
          tone="go"
          size="round"
          isDisabled={picked === null}
          onPress={picked === null ? undefined : () => onChoose(picked.action)}
        />
      </div>
    </SheetPanel>
  );
}
