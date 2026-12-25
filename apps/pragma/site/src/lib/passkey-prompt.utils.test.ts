import { describe, expect, it } from 'vitest';
import { nameClosedPrompt, PasskeyPromptClosedError } from './passkey-prompt.utils';

function namedError(name: string): Error {
  return Object.assign(new Error('closed'), { name });
}

// @FollowsBlueprint test-pure-unit
describe('nameClosedPrompt', () => {
  it.each([
    ['the member closed the prompt', namedError('NotAllowedError')],
    ['the browser dropped the prompt', namedError('AbortError')],
  ])('names a closed prompt when %s, and keeps its cause', (_case, error) => {
    const named = nameClosedPrompt(error);
    expect(named).toBeInstanceOf(PasskeyPromptClosedError);
    expect(named).toMatchObject({ name: 'PasskeyPromptClosedError', message: error.name });
    expect(Reflect.get(Object(named), 'cause')).toBe(error);
  });

  it.each([
    ['the device refused for another reason', namedError('InvalidStateError')],
    ['something that is no error', { name: 'AbortError' }],
  ])('leaves alone %s', (_case, error) => {
    expect(nameClosedPrompt(error)).toBe(error);
  });
});
