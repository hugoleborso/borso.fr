import { useTranslation } from 'react-i18next';
import { PictureOption } from '@/components/atoms/PictureOption';
import { setLook } from '@/state/appState';
import { useLook } from '@/theme/look.hook';
import { getLook, LOOKS, type LookSchemes } from '@/theme/looks.utils';

const SCHEMES_KEY = {
  dark: 'looks.schemes.dark',
  'light-and-dark': 'looks.schemes.light-and-dark',
} as const satisfies Record<LookSchemes, string>;

// @FollowsBlueprint molecule-presentational
export function LookPicker() {
  const { t } = useTranslation();
  const { lookId } = useLook();
  const look = getLook(lookId);
  return (
    <fieldset className="flex flex-col gap-2 min-w-0">
      <legend className="mb-2 font-bold">{t('looks.look')}</legend>
      <div className="grid grid-cols-4 gap-1">
        {LOOKS.map((offered) => (
          <PictureOption
            key={offered.id}
            label={t(offered.nameKey)}
            groupName="look"
            isChosen={offered.id === lookId}
            onChoose={() => setLook(offered.id)}
          >
            <img src={offered.pawnUrl} alt="" className="w-16 aspect-square rounded-2xl" />
          </PictureOption>
        ))}
      </div>
      <p className="text-sm text-ink-muted" aria-live="polite">
        {t(look.ideaKey)} {t(SCHEMES_KEY[look.schemes])}
      </p>
    </fieldset>
  );
}
