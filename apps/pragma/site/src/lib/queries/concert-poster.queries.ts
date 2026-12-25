/** @Feature concert-registrations */

import {
  checkPoster,
  isPdfPoster,
  type PosterContentType,
  PosterRefusal,
} from '../../routes/concerts/concert-public-page.core';
import { ApiError, api } from '../api.client';
import { sendFileToPresignedUrl } from '../object-upload.adapter';
import { renderPdfPosterAsPng } from '../pdf-poster.adapter';
import { NetworkDropError } from '../read-batch.core';

interface PosterFile {
  readonly file: File;
  readonly contentType: PosterContentType;
}

const UPLOAD_REFUSED_STATUS = 502;

async function uploadPoster(sessionId: string, poster: PosterFile): Promise<string> {
  const minted = await api.api['concert-registrations'].concerts[':sessionId'][
    'poster-upload'
  ].$post({
    param: { sessionId },
    json: { contentType: poster.contentType, byteSize: poster.file.size },
  });
  if (!minted.ok) throw new ApiError(minted.status, `poster upload ${minted.status}`, null);
  const { uploadUrl, s3Key } = await minted.json();
  const sent = await sendFileToPresignedUrl(uploadUrl, poster.file);
  if (sent.kind === 'unreachable') throw new NetworkDropError('poster unreachable');
  if (sent.kind !== 'sent') throw new ApiError(UPLOAD_REFUSED_STATUS, `poster ${sent.kind}`, null);
  return s3Key;
}

async function preparePoster(file: File): Promise<PosterFile> {
  const isPdf = isPdfPoster(file.type);
  const image = isPdf ? await renderPdfPosterAsPng(file) : file;
  const { contentType, refusalKey } = checkPoster(image.type, image.size);
  if (contentType === null) throw new PosterRefusal(refusalKey ?? 'sessions.posterWrongType');
  return { file: image, contentType };
}

// @FollowsBlueprint query-module
export async function savePoster(sessionId: string, poster: File | null | undefined) {
  if (poster === undefined || poster === null) return poster;
  return await uploadPoster(sessionId, await preparePoster(poster));
}
