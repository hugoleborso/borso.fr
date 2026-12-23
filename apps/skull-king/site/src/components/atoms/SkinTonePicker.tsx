import { useTranslation } from 'react-i18next';
import { type PirateAvatar, SKIN_TONES } from '@domain/pirate-avatar.core';
import { SKIN_HEX } from '@site/lib/pirate-portrait.core';

export interface SkinTonePickerProps {
  readonly avatar: PirateAvatar;
  readonly onChange: (avatar: PirateAvatar) => void;
}

// @FollowsBlueprint atom-plain
export function SkinTonePicker({ avatar, onChange }: SkinTonePickerProps) {
  const { t } = useTranslation();
  return (
    <div
      role="group"
      aria-label={t('pirate.parts.skin')}
      className="flex items-center justify-between gap-2"
    >
      {SKIN_TONES.map((tone, index) => (
        <button
          key={tone}
          type="button"
          aria-label={t('pirate.skinTone', { number: index + 1 })}
          aria-pressed={tone === avatar.skin}
          onClick={() => {
            onChange({ ...avatar, skin: tone });
          }}
          className="flex size-11 cursor-pointer items-center justify-center rounded-full aria-pressed:ring-2 aria-pressed:ring-accent"
        >
          <svg viewBox="0 0 10 10" className="size-9" aria-hidden="true" focusable="false">
            <circle cx="5" cy="5" r="5" fill={`#${SKIN_HEX[tone]}`} />
          </svg>
        </button>
      ))}
    </div>
  );
}
