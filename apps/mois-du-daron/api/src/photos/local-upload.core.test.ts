import { describe, expect, it } from 'vitest';
import { isUploadAsSigned } from './local-upload.core';
import type { LocalUpload } from './photo.types';

const UPLOAD: LocalUpload = {
  objectKey: 'proofs/member-1/0b9a3c52-6f0e-4d3e-9a57-0c1d2e3f4a5b.jpg',
  signedLength: 3,
  contentType: 'image/jpeg',
  bytes: new Uint8Array([1, 2, 3]),
};

// @FollowsBlueprint test-pure-unit
describe('isUploadAsSigned', () => {
  it('takes the size and the type that were signed', () => {
    expect(isUploadAsSigned(UPLOAD)).toBe(true);
  });

  it('refuses another size, another type, no type and a path that is no photo key', () => {
    expect(isUploadAsSigned({ ...UPLOAD, signedLength: 4 })).toBe(false);
    expect(isUploadAsSigned({ ...UPLOAD, contentType: 'image/png' })).toBe(false);
    expect(isUploadAsSigned({ ...UPLOAD, contentType: undefined })).toBe(false);
    expect(isUploadAsSigned({ ...UPLOAD, objectKey: 'proofs/../secret.jpg' })).toBe(false);
  });
});
