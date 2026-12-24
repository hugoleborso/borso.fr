import { clsx } from 'clsx';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { previewPhoto } from '../../lib/photo-preview.adapter';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';

const SOURCES = [
  {
    key: 'photo.camera',
    icon: 'camera',
    capture: 'environment',
    tileClass: 'pointer-fine:hidden',
  },
  { key: 'photo.files', icon: 'photo', capture: undefined, tileClass: null },
] as const;

interface PhotoFieldProps {
  readonly photo: File | null;
  readonly onPhotoChange: (photo: File | null) => void;
  readonly isDisabled?: boolean;
}

// @FollowsBlueprint molecule-field
export function PhotoField({ photo, onPhotoChange, isDisabled = false }: PhotoFieldProps) {
  const { t } = useTranslation();
  const preview = useMemo(() => (photo === null ? null : previewPhoto(photo)), [photo]);

  if (preview !== null) {
    return (
      <div className="relative min-h-[calc(8rem-var(--shell-shortage)*0.25)] flex-auto bg-ink lg:min-h-28">
        <img
          ref={preview}
          alt={t('photo.label')}
          className="absolute inset-0 size-full object-contain"
        />
        <span className="absolute top-0 right-0">
          <Button
            variant="strong"
            size="icon"
            disabled={isDisabled}
            aria-label={t('photo.remove')}
            title={t('photo.remove')}
            onClick={() => {
              onPhotoChange(null);
            }}
          >
            <Icon name="close" />
          </Button>
        </span>
      </div>
    );
  }
  return (
    <div
      role="group"
      aria-label={t('photo.label')}
      className="flex min-h-24 min-w-0 flex-auto gap-0.5"
    >
      {SOURCES.map((source) => (
        <label
          key={source.key}
          title={t(source.key)}
          className={clsx(
            'flex flex-1 cursor-pointer items-center justify-center bg-sunk transition-colors hover:bg-line has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink',
            source.tileClass,
          )}
        >
          <input
            type="file"
            accept="image/*"
            capture={source.capture}
            aria-label={t(source.key)}
            className="sr-only"
            onChange={(event) => {
              onPhotoChange(event.target.files?.item(0) ?? null);
            }}
          />
          <Icon name={source.icon} className="size-9" />
        </label>
      ))}
    </div>
  );
}
