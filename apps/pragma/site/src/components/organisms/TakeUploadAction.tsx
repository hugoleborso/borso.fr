/** @Feature takes */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from '../atoms/IconButton';
import { TakeUploadForm } from './TakeUploadForm';

export interface TakeUploadActionProps {
  readonly songId: string;
  readonly songTitle: string;
}

// @FollowsBlueprint organism-presentational
export function TakeUploadAction({ songId, songTitle }: TakeUploadActionProps): JSX.Element {
  const { t } = useTranslation();
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  return (
    <>
      <IconButton
        variant="secondary"
        icon="upload"
        needsNetwork
        label={t('takes.upload')}
        onClick={() => setIsUploadOpen(true)}
      />
      {isUploadOpen ? (
        <TakeUploadForm
          songId={songId}
          songTitle={songTitle}
          presetSessionId={null}
          onClose={() => setIsUploadOpen(false)}
        />
      ) : null}
    </>
  );
}
