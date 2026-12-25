/** @Feature songs */

import type { JSX } from 'react';
import type { ReadOutcome } from '../../lib/read-outcome.utils';
import { DocumentFrame } from '../atoms/DocumentFrame';
import { PreviewImage } from '../atoms/PreviewImage';
import { ReadStatus } from './ReadStatus';

export interface UploadedChartPreviewProps {
  readonly kind: 'pdf' | 'image';
  readonly objectKey: string;
  readonly signedPreviewUrl: string | null;
  readonly outcome: ReadOutcome;
}

const DOCUMENT_CLASS = 'w-full h-[720px] border border-rule rounded-md';

const IMAGE_CLASS = 'max-w-full rounded-md border border-rule';

// @FollowsBlueprint molecule-presentational
export function UploadedChartPreview({
  kind,
  objectKey,
  signedPreviewUrl,
  outcome,
}: UploadedChartPreviewProps): JSX.Element {
  if (signedPreviewUrl === null) return <ReadStatus outcome={outcome} />;
  if (kind === 'pdf') {
    return <DocumentFrame source={signedPreviewUrl} title={objectKey} className={DOCUMENT_CLASS} />;
  }
  return (
    <PreviewImage source={signedPreviewUrl} alternativeText={objectKey} className={IMAGE_CLASS} />
  );
}
