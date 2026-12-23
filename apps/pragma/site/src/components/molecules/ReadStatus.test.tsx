// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { ReadStatus } from './ReadStatus';

const READ_FAILED = 'The latest data could not be loaded. Check the connection.';

// @FollowsBlueprint test-component-render
describe('ReadStatus', () => {
  afterEach(cleanup);

  it.each([
    ['loading', 'Loading…'],
    ['unread', READ_FAILED],
    ['read', 'Nothing yet.'],
  ] as const)('when the list is %s, says "%s"', (outcome, sentence) => {
    const { container } = render(<ReadStatus outcome={outcome}>Nothing yet.</ReadStatus>);
    expect(container.textContent).toBe(sentence);
  });
});
