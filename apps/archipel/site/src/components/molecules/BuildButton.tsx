import type { PlayerColour } from '@domain/game-settings.types';
import { TableButton } from '@site/components/atoms/TableButton';
import { ConceptIcon } from '@site/components/molecules/ConceptIcon';
import type { BuildButtonShape } from '@site/lib/build-access.core';
import { BUILD_CONCEPTS, type BuildChoice } from '@site/lib/build-choices.core';
import { selectBuildLabelKey } from '@site/lib/game-labels.core';
import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

interface BuildButtonProps {
  readonly shape: BuildButtonShape;
  readonly chosen: BuildChoice | null;
  readonly colour: PlayerColour | null;
  readonly isOpen: boolean;
  readonly onPress: () => void;
}

const ICON_SIZE = 20;

// @FollowsBlueprint molecule-presentational
export function BuildButton({ shape, chosen, colour, isOpen, onPress }: BuildButtonProps) {
  const { t } = useTranslation('game');
  const isRound = shape === 'round';
  const name = chosen === null ? t('build.title') : t(selectBuildLabelKey(chosen));
  return (
    <TableButton
      tone={chosen === null ? 'paper' : 'chosen'}
      size={isRound ? 'square' : 'band'}
      className={clsx('shrink-0', { '@max-[21rem]:w-11 @max-[21rem]:px-0': !isRound })}
      label={chosen === null ? name : t('build.chosen', { build: name })}
      isExpanded={isOpen}
      onPress={onPress}
      testId="build-button"
    >
      <ConceptIcon
        concept={chosen === null ? 'ui.build' : BUILD_CONCEPTS[chosen]}
        colour={colour}
        size={ICON_SIZE}
        className={clsx('shrink-0', { 'max-lg:@max-[22.125rem]:@min-[21rem]:hidden': !isRound })}
      />
      <span className={isRound ? 'sr-only' : '@max-[21rem]:sr-only'}>{name}</span>
    </TableButton>
  );
}
