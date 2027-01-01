import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Glyph } from '../atoms/Glyph';

export interface ExpansionSwitchProps {
  readonly isOn: boolean;
  readonly onChange: (isOn: boolean) => void;
}

// @FollowsBlueprint molecule-presentational
export function ExpansionSwitch({ isOn, onChange }: ExpansionSwitchProps) {
  const { t } = useTranslation();
  return (
    <Button
      variant="toggle"
      aria-pressed={isOn}
      onClick={() => {
        onChange(!isOn);
      }}
    >
      <Glyph name="compass" />
      {t('home.expansion')}
    </Button>
  );
}
