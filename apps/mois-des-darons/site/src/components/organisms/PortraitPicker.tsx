/** @Feature account */

import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { getPortraitAddress } from '../../lib/api.client';
import { type SignedInMember, useChangePortrait } from '../../lib/queries/account.queries';
import { useUploadPhoto } from '../../lib/queries/photos.queries';
import { FailureNote } from '../atoms/FailureNote';
import { Portrait } from '../atoms/Portrait';
import { PhotoSourceButton } from '../molecules/PhotoSourceButton';
import { describePortraitSend } from './portrait-picker.core';

interface PortraitPickerProps {
  readonly member: SignedInMember;
  readonly isFrozen: boolean;
}

// @FollowsBlueprint organism-mutation-panel
export function PortraitPicker({ member, isFrozen }: PortraitPickerProps) {
  const { t } = useTranslation();
  const uploadPhoto = useUploadPhoto();
  const changePortrait = useChangePortrait();
  const { isPending, error } = describePortraitSend(uploadPhoto, changePortrait);

  const send = (file: File) => {
    changePortrait.reset();
    uploadPhoto.mutate(
      { file, purpose: 'portrait' },
      {
        onSuccess: ({ objectKey }) => {
          changePortrait.mutate({ objectKey });
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <div aria-busy={isPending} className="relative flex w-fit bg-ink">
        <span className={clsx('flex transition-opacity', isPending ? 'opacity-40' : null)}>
          <Portrait size="lg" pseudo={member.pseudo} photoAddress={getPortraitAddress(member)} />
        </span>
        {isFrozen ? null : (
          <span className="absolute bottom-0 left-full flex flex-col">
            <span className="hidden pointer-coarse:block">
              <PhotoSourceButton
                source="camera"
                label={t('me.camera')}
                isDisabled={isPending}
                onPick={send}
              />
            </span>
            <PhotoSourceButton
              source="files"
              label={t('me.files')}
              isDisabled={isPending}
              onPick={send}
            />
          </span>
        )}
      </div>
      <span
        data-portrait-failure=""
        className="block w-0 *:w-[calc(100vw-2.5rem)] empty:hidden lg:w-auto lg:*:w-auto"
      >
        <FailureNote failure={error} />
      </span>
    </div>
  );
}
