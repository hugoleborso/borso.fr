/**
 * @vitest-environment node
 */

import { NotFound, S3Client } from '@aws-sdk/client-s3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runInWideEvent } from '../helpers/observability/wide-event.setup';
import { openS3PhotoStore } from './s3-photo-store.adapter';

const BUCKET = 'mois-des-darons-test-photos';
const OBJECT_KEY = 'proofs/member-1/0b9a3c52-6f0e-4d3e-9a57-0c1d2e3f4a5b.jpg';
const EXPIRES_IN_SECONDS = 120;

function stubAnswer(answer: () => Promise<unknown>) {
  // eslint-disable-next-line @typescript-eslint/no-misused-promises -- S3Client.send is overloaded and its last signature, the callback form, returns void; the adapter calls the promise form, which is what this stub answers
  return vi.spyOn(S3Client.prototype, 'send').mockImplementationOnce(answer);
}

async function signUpload(): Promise<URL> {
  const store = openS3PhotoStore(BUCKET);
  return new URL(
    await store.presignUpload({
      objectKey: OBJECT_KEY,
      contentLength: 2_048,
      expiresInSeconds: EXPIRES_IN_SECONDS,
    }),
  );
}

async function signRead(): Promise<URL> {
  const store = openS3PhotoStore(BUCKET);
  return new URL(
    await store.presignRead({ objectKey: OBJECT_KEY, expiresInSeconds: EXPIRES_IN_SECONDS }),
  );
}

// @FollowsBlueprint test-node-adapter
describe('openS3PhotoStore', () => {
  beforeEach(() => {
    vi.stubEnv('AWS_REGION', 'eu-west-1');
    vi.stubEnv('AWS_ACCESS_KEY_ID', 'AKIAIOSFODNN7EXAMPLE');
    vi.stubEnv('AWS_SECRET_ACCESS_KEY', 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('signs an upload for one key, one size and one type, for a short time', async () => {
    const url = await signUpload();
    expect(url.host).toBe(`${BUCKET}.s3.eu-west-1.amazonaws.com`);
    expect(url.pathname).toBe(`/${OBJECT_KEY}`);
    expect(url.searchParams.get('X-Amz-Expires')).toBe('120');
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toBe('content-length;content-type;host');
  });

  it('signs no checksum, since the bytes are not known yet', async () => {
    expect([...(await signUpload()).searchParams.keys()].join(' ')).not.toMatch(/checksum/iu);
  });

  it('signs a read that is always answered as a JPEG', async () => {
    const url = await signRead();
    expect(url.pathname).toBe(`/${OBJECT_KEY}`);
    expect(url.searchParams.get('X-Amz-Expires')).toBe('120');
    expect(url.searchParams.get('response-content-type')).toBe('image/jpeg');
  });

  it('signs for the region of the stack when the environment names none', async () => {
    vi.stubEnv('AWS_REGION', undefined);
    expect((await signRead()).host).toBe(`${BUCKET}.s3.eu-west-3.amazonaws.com`);
  });

  it('saves a photo as a JPEG', async () => {
    const send = stubAnswer(() => Promise.resolve({}));
    const bytes = new Uint8Array([1, 2, 3]);
    await openS3PhotoStore(BUCKET).save(OBJECT_KEY, bytes);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        input: { Bucket: BUCKET, Key: OBJECT_KEY, Body: bytes, ContentType: 'image/jpeg' },
      }),
    );
  });

  it('counts the save of a photo on the wide event, without the key', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    stubAnswer(() => Promise.resolve({}));
    const bytes = new Uint8Array([1, 2, 3]);
    await runInWideEvent({}, async () => {
      await openS3PhotoStore(BUCKET).save(OBJECT_KEY, bytes);
    });
    const line = String(write.mock.calls[0]?.[0]);
    expect(JSON.parse(line)).toMatchObject({ 'photo_store.calls': 1, 'photo_store.failures': 0 });
    expect(line).not.toContain(OBJECT_KEY);
  });

  it('finds a photo the bucket holds', async () => {
    const send = stubAnswer(() => Promise.resolve({}));
    expect(await openS3PhotoStore(BUCKET).isStored(OBJECT_KEY)).toBe(true);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ input: { Bucket: BUCKET, Key: OBJECT_KEY } }),
    );
  });

  it('counts the check of a photo on the wide event, without the key', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    stubAnswer(() => Promise.resolve({}));
    await runInWideEvent({}, async () => await openS3PhotoStore(BUCKET).isStored(OBJECT_KEY));
    const line = String(write.mock.calls[0]?.[0]);
    expect(JSON.parse(line)).toMatchObject({ 'photo_store.calls': 1, 'photo_store.failures': 0 });
    expect(line).not.toContain(OBJECT_KEY);
  });

  it('answers false for a photo nobody uploaded', async () => {
    stubAnswer(() => Promise.reject(new NotFound({ message: 'Not Found', $metadata: {} })));
    expect(await openS3PhotoStore(BUCKET).isStored(OBJECT_KEY)).toBe(false);
  });

  it('passes a refused read on, so it is not mistaken for a missing photo', async () => {
    const refusal = new Error('Access Denied');
    stubAnswer(() => Promise.reject(refusal));
    await expect(openS3PhotoStore(BUCKET).isStored(OBJECT_KEY)).rejects.toBe(refusal);
  });
});
