// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { cleanup, render } from '@testing-library/react';
import i18next from 'i18next';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GoogleButton } from './GoogleButton';

const GOOGLE_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

function listGoogleScripts(): HTMLScriptElement[] {
  return [...document.head.querySelectorAll('script')].filter(({ src }) =>
    src.startsWith(GOOGLE_SCRIPT_URL),
  );
}

async function openAccountIn(language: string): Promise<void> {
  cleanup();
  await act(async () => {
    await i18next.changeLanguage(language);
  });
  render(<GoogleButton clientId="archipel-client" isNoticeShown onCredential={vi.fn()} />);
}

// @FollowsBlueprint test-component-render
describe('GoogleButton', () => {
  afterEach(() => {
    cleanup();
    for (const script of listGoogleScripts()) script.remove();
  });

  it('asks Google for a button in the language of the app, then in the new one after a change', async () => {
    await openAccountIn('fr');
    expect(listGoogleScripts().map(({ src }) => src)).toStrictEqual([`${GOOGLE_SCRIPT_URL}?hl=fr`]);
    await openAccountIn('en');
    expect(listGoogleScripts().map(({ src }) => src)).toStrictEqual([
      `${GOOGLE_SCRIPT_URL}?hl=fr`,
      `${GOOGLE_SCRIPT_URL}?hl=en`,
    ]);
  });
});
