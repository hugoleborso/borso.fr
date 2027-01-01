/**
 * @DependsOnExternal aws-s3
 */

import {
  GetObjectCommand,
  HeadObjectCommand,
  NotFound,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { measureOutboundCall, measureOutboundRead } from '@borso/shared/observability/wide-event';
import { PHOTO_CONTENT_TYPE, type PhotoStore } from './photo.types';

const DEFAULT_REGION = 'eu-west-3';
const HEADERS_AN_UPLOAD_MUST_REPEAT = new Set(['content-type']);

// @FollowsBlueprint adapter-external-service
export function openS3PhotoStore(bucket: string): PhotoStore {
  const client = new S3Client({
    region: process.env.AWS_REGION ?? DEFAULT_REGION,
    // Stryker disable next-line StringLiteral: equivalent mutant, since the SDK adds a checksum only for the exact value WHEN_SUPPORTED
    requestChecksumCalculation: 'WHEN_REQUIRED',
  });
  return {
    presignUpload: async ({ objectKey, contentLength, expiresInSeconds }) =>
      await getSignedUrl(
        client,
        new PutObjectCommand({
          Bucket: bucket,
          Key: objectKey,
          ContentType: PHOTO_CONTENT_TYPE,
          ContentLength: contentLength,
        }),
        { expiresIn: expiresInSeconds, signableHeaders: HEADERS_AN_UPLOAD_MUST_REPEAT },
      ),
    presignRead: async ({ objectKey, expiresInSeconds }) =>
      await getSignedUrl(
        client,
        new GetObjectCommand({
          Bucket: bucket,
          Key: objectKey,
          ResponseContentType: PHOTO_CONTENT_TYPE,
        }),
        { expiresIn: expiresInSeconds },
      ),
    save: async (objectKey, bytes) => {
      await measureOutboundCall(
        'photo_store',
        async () =>
          await client.send(
            new PutObjectCommand({
              Bucket: bucket,
              Key: objectKey,
              Body: bytes,
              ContentType: PHOTO_CONTENT_TYPE,
            }),
          ),
      );
    },
    isStored: async (objectKey) => {
      try {
        await measureOutboundRead(
          'photo_store',
          async () => await client.send(new HeadObjectCommand({ Bucket: bucket, Key: objectKey })),
        );
        return true;
      } catch (error) {
        if (error instanceof NotFound) return false;
        throw error;
      }
    },
  };
}
