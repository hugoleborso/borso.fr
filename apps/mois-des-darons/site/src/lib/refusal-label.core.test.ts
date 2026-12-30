import { describe, expect, it } from 'vitest';
import frenchCommon from '../i18n/fr/common.json';
import { ApiError } from '@borso/shared/http/api-failure';
import { UnreadablePhotoError } from './photo-size.core';
import { selectRefusalLabelKey } from './refusal-label.core';

const CODES_WITH_A_SENTENCE = Object.keys(frenchCommon.refusal).filter(
  (code) => code !== 'unreachable' && code !== 'photo-unreadable',
);

// @FollowsBlueprint test-pure-unit
describe('selectRefusalLabelKey', () => {
  it.each(CODES_WITH_A_SENTENCE)('gives %s its own sentence', (code) => {
    expect(selectRefusalLabelKey(new ApiError(409, code))).toBe(`refusal.${code}`);
  });

  it('gives the general sentence to a code this version of the site does not know', () => {
    expect(selectRefusalLabelKey(new ApiError(409, 'brand-new-rule'))).toBe(
      'refusal.unexpected-failure',
    );
  });

  it('says the network is missing when the request never reached the API', () => {
    expect(selectRefusalLabelKey(new TypeError('Failed to fetch'))).toBe('refusal.unreachable');
  });

  it('says when this browser cannot read the photo', () => {
    expect(selectRefusalLabelKey(new UnreadablePhotoError('x'))).toBe('refusal.photo-unreadable');
  });

  it('gives the general sentence to anything else', () => {
    expect(selectRefusalLabelKey(new Error('boom'))).toBe('refusal.unexpected-failure');
  });
});
