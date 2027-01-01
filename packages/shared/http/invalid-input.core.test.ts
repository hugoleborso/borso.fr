import { describe, expect, it } from 'vitest';
import { buildInvalidInputRefusal } from './invalid-input.core';

class RefusalError extends Error {}

const refuseInvalidInput = buildInvalidInputRefusal(RefusalError, 'value-out-of-range');

// @FollowsBlueprint test-pure-unit
describe('buildInvalidInputRefusal', () => {
  it('lets a valid input through', () => {
    expect(() => {
      refuseInvalidInput({ success: true });
    }).not.toThrow();
  });

  it('refuses an invalid input with the error and the code of the application', () => {
    expect(() => {
      refuseInvalidInput({ success: false });
    }).toThrow(new RefusalError('value-out-of-range'));
  });
});
