import { describe, expect, it } from 'vitest';
import {
  changePhoto,
  EMPTY_DECLARATION_VALUES,
  selectSubmitLook,
} from './declare-success-form.core';

const PHOTO = new File(['bytes'], 'photo.jpg', { type: 'image/jpeg' });

// @FollowsBlueprint test-pure-unit
describe('changePhoto', () => {
  it('starts with no photo, and shows a photo to everyone', () => {
    expect(EMPTY_DECLARATION_VALUES).toEqual({ photo: null, isProofAdminsOnly: false });
    expect(changePhoto(EMPTY_DECLARATION_VALUES, PHOTO)).toEqual({
      photo: PHOTO,
      isProofAdminsOnly: false,
    });
  });

  it('keeps the box ticked for another photo, and unticks it with no photo left', () => {
    const ticked = { photo: PHOTO, isProofAdminsOnly: true };
    expect(changePhoto(ticked, PHOTO)).toEqual(ticked);
    expect(changePhoto(ticked, null)).toEqual(EMPTY_DECLARATION_VALUES);
  });
});

describe('selectSubmitLook', () => {
  it('offers to send, says it is sending, then offers to try again', () => {
    expect(selectSubmitLook(false, null)).toBe('ready');
    expect(selectSubmitLook(true, null)).toBe('sending');
    expect(selectSubmitLook(false, new Error('offline'))).toBe('failed');
  });
});
