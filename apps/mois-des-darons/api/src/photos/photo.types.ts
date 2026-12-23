export const PHOTO_CONTENT_TYPE = 'image/jpeg';

export const PHOTO_PURPOSES = ['proof', 'portrait'] as const;

export type PhotoPurpose = (typeof PHOTO_PURPOSES)[number];

export interface PhotoOwnership {
  readonly purpose: PhotoPurpose;
  readonly memberId: string;
}

export interface UploadAddressRequest {
  readonly objectKey: string;
  readonly contentLength: number;
  readonly expiresInSeconds: number;
}

export interface ReadAddressRequest {
  readonly objectKey: string;
  readonly expiresInSeconds: number;
}

// @FollowsBlueprint domain-types-module
export interface PhotoStore {
  readonly presignUpload: (request: UploadAddressRequest) => Promise<string>;
  readonly presignRead: (request: ReadAddressRequest) => Promise<string>;
  readonly save: (objectKey: string, bytes: Uint8Array) => Promise<void>;
  readonly isStored: (objectKey: string) => Promise<boolean>;
}

export interface LocalUpload {
  readonly objectKey: string;
  readonly signedLength: number;
  readonly contentType: string | undefined;
  readonly bytes: Uint8Array;
}

export interface LocalPhotoStore extends PhotoStore {
  readonly write: (upload: LocalUpload) => Promise<'stored' | 'refused'>;
  readonly read: (objectKey: string) => Promise<Uint8Array<ArrayBuffer> | null>;
}
