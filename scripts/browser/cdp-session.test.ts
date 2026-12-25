import { describe, expect, it } from 'vitest';
import { createSender } from './cdp-session';

const DESCRIPTION =
  "SyntaxError: Failed to execute 'querySelectorAll' on 'Document': 'button[' is not a valid selector.\n    at <anonymous>:1:10";
const THROWN = {
  type: 'object',
  subtype: 'error',
  className: 'DOMException',
  description: DESCRIPTION,
};
const REPLY_OF_CHROMIUM_TO_AN_INVALID_SELECTOR = {
  result: { ...THROWN, objectId: '-2367431580583331705.2.1' },
  exceptionDetails: {
    exceptionId: 1,
    text: 'Uncaught',
    lineNumber: 0,
    columnNumber: 9,
    scriptId: '5',
    exception: { ...THROWN, objectId: '-2367431580583331705.2.2' },
  },
};

class AnsweringSocket extends EventTarget implements Pick<WebSocket, 'send'> {
  constructor(private readonly result: object) {
    super();
  }

  send(): void {
    const data = JSON.stringify({ id: 1, result: this.result });
    this.dispatchEvent(new MessageEvent('message', { data }));
  }
}

// @FollowsBlueprint test-pure-unit
describe('createSender', () => {
  it('returns the value the page answered', async () => {
    const send = createSender(new AnsweringSocket({ result: { type: 'number', value: 7 } }));
    await expect(send('Runtime.evaluate')).resolves.toBe(7);
  });

  it('throws the first line of what the page threw, such as on an invalid selector', async () => {
    const send = createSender(new AnsweringSocket(REPLY_OF_CHROMIUM_TO_AN_INVALID_SELECTOR));
    await expect(send('Runtime.evaluate')).rejects.toThrow(
      /^SyntaxError: Failed to execute .* is not a valid selector\.$/u,
    );
  });
});
