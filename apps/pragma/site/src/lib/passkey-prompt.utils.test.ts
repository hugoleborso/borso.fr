import { describe, expect, it } from 'vitest';
import { isPasskeyPromptClosed } from './passkey-prompt.utils';

function namedError(name: string): Error {
  return Object.assign(new Error('closed'), { name });
}

// @FollowsBlueprint test-pure-unit
describe('isPasskeyPromptClosed', () => {
  it.each([
    ['the member closed the prompt', namedError('NotAllowedError'), true],
    ['the browser dropped the prompt', namedError('AbortError'), true],
    ['the device refused for another reason', namedError('InvalidStateError'), false],
    ['something that is no error', { name: 'AbortError' }, false],
  ])('when %s', (_case, error, isClosed) => {
    expect(isPasskeyPromptClosed(error)).toBe(isClosed);
  });
});
