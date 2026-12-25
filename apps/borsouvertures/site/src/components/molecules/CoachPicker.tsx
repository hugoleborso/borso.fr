import { useTranslation } from 'react-i18next';
import { COACH_CHARACTERS } from '@/coach/coach-character.core';
import { useCoachCharacterId } from '@/coach/coach-character.hook';
import { CoachAvatar } from '@/components/atoms/CoachAvatar';
import { PictureOption } from '@/components/atoms/PictureOption';
import { setCoachCharacter } from '@/state/appState';

// @FollowsBlueprint molecule-presentational
export function CoachPicker() {
  const { t } = useTranslation();
  const chosenId = useCoachCharacterId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 shorter:mb-1 font-bold">{t('looks.coach')}</legend>
      <div className="grid grid-cols-4 gap-1">
        {Object.values(COACH_CHARACTERS).map((character) => (
          <PictureOption
            key={character.id}
            label={character.name}
            groupName="coach"
            isChosen={character.id === chosenId}
            onChoose={() => setCoachCharacter(character.id)}
          >
            <span aria-hidden="true" className="w-16 shorter:w-14">
              <CoachAvatar characterId={character.id} mood="calm" />
            </span>
          </PictureOption>
        ))}
      </div>
    </fieldset>
  );
}
