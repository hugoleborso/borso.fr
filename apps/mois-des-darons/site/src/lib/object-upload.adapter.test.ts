import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasSentPhotoToSignedAddress } from './object-upload.adapter';

const PHOTO = new Blob(['jpeg'], { type: 'image/jpeg' });
const ADDRESS = 'https://photos.example/proofs/m1/one.jpg?signature=s';

function answerWith(status: number) {
  const send = vi.fn<typeof fetch>(() => Promise.resolve(new Response(null, { status })));
  vi.stubGlobal('fetch', send);
  return send;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-pure-unit
describe('hasSentPhotoToSignedAddress', () => {
  it('sends the bytes under the type the address was signed for', async () => {
    const send = answerWith(200);
    expect(await hasSentPhotoToSignedAddress(ADDRESS, PHOTO)).toBe(true);
    expect(send).toHaveBeenCalledWith(ADDRESS, {
      method: 'PUT',
      body: PHOTO,
      headers: { 'content-type': 'image/jpeg' },
    });
  });

  it('says when the store refuses the photo', async () => {
    answerWith(403);
    expect(await hasSentPhotoToSignedAddress(ADDRESS, PHOTO)).toBe(false);
  });
});
