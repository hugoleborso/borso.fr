/** @Feature uploads */

import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { selectUnkeptFailureKey } from '../../lib/needs-network.utils';
import { hasSentFileToPresignedUrl } from '../../lib/object-upload.adapter';
import { useSignChartUpload } from '../../lib/queries/uploads.queries';
import {
  FILE_DROP_MAX_MEBIBYTES,
  type FileDropChartKind,
  selectRejectionMessageKey,
  validateChartFile,
} from '../molecules/file-drop.utils';

export interface ChartUploadResult {
  readonly kind: FileDropChartKind;
  readonly objectKey: string;
}

export interface ChartUploadFailure {
  readonly error: unknown;
  readonly message: string;
}

export interface ChartUploadController {
  readonly isBusy: boolean;
  readonly failure: ChartUploadFailure | null;
  readonly upload: (file: File) => Promise<ChartUploadResult | null>;
  readonly clearFailure: () => void;
}

// @FollowsBlueprint hook-timer-owned-by-handlers
export function useChartUpload(songId: string | undefined): ChartUploadController {
  const { t } = useTranslation();
  const sign = useSignChartUpload();
  const [failure, setFailure] = useState<ChartUploadFailure | null>(null);

  const upload = async (file: File): Promise<ChartUploadResult | null> => {
    setFailure(null);
    const validated = validateChartFile(file);
    if (!validated.ok) {
      setFailure({
        error: null,
        message: t(selectRejectionMessageKey(validated.reason), { maxMb: FILE_DROP_MAX_MEBIBYTES }),
      });
      return null;
    }
    try {
      const signed = await sign.mutateAsync({
        contentType: validated.contentType,
        contentLength: file.size,
        songId,
      });
      const hasSent = await hasSentFileToPresignedUrl(signed.uploadUrl, file);
      if (!hasSent) {
        setFailure({ error: null, message: t('catalog.uploadFailed') });
        return null;
      }
      return { kind: validated.kind, objectKey: signed.objectKey };
    } catch (error) {
      setFailure({
        error,
        message: t(selectUnkeptFailureKey(error, 'catalog.uploadFailed')),
      });
      return null;
    }
  };

  return {
    isBusy: useIsSending(sign.sends, { songId }),
    failure,
    upload,
    clearFailure: () => setFailure(null),
  };
}
