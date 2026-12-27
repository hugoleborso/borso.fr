import { useTranslation } from 'react-i18next';
import type { PirateAvatar } from '@domain/pirate-avatar.core';
import { STEPPED_PARTS, stepPiratePart } from '@site/lib/pirate-editor.core';
import { PIRATE_PART_KEYS } from '@site/lib/translation-keys.core';
import { Button } from '../atoms/Button';

const PREVIOUS = -1;
const NEXT = 1;

export interface PirateEditorProps {
  readonly avatar: PirateAvatar;
  readonly onChange: (avatar: PirateAvatar) => void;
}

// @FollowsBlueprint molecule-presentational
export function PirateEditor({ avatar, onChange }: PirateEditorProps) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-2 gap-3 short:gap-y-1.5 narrow:-mx-2 narrow:gap-x-2">
      {STEPPED_PARTS.map((part) => {
        const partName = t(PIRATE_PART_KEYS[part]);
        return (
          <div
            key={part}
            role="group"
            aria-label={partName}
            className="flex min-w-0 items-center justify-between gap-1 narrow:gap-0"
          >
            <Button
              variant="raised"
              size="stepSquare"
              aria-label={t('pirate.previous', { part: partName })}
              onClick={() => {
                onChange(stepPiratePart(avatar, part, PREVIOUS));
              }}
            >
              ‹
            </Button>
            <span className="min-w-0 text-center text-xs font-semibold text-muted narrow:text-[0.6875rem]">
              {partName}
            </span>
            <Button
              variant="raised"
              size="stepSquare"
              aria-label={t('pirate.next', { part: partName })}
              onClick={() => {
                onChange(stepPiratePart(avatar, part, NEXT));
              }}
            >
              ›
            </Button>
          </div>
        );
      })}
    </div>
  );
}
