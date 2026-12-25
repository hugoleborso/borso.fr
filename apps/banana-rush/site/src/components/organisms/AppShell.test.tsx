// @vitest-environment jsdom
import { switchLocale } from '@site/i18n/i18n.setup';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { AppShell } from './AppShell';

describe('AppShell', () => {
  beforeAll(async () => {
    await switchLocale('fr');
  });

  it('gives the way home and each language a target of 44 px at least', () => {
    const page = document.createElement('div');
    page.innerHTML = renderToStaticMarkup(<AppShell>écran</AppShell>);
    expect(page.querySelector('header a')?.classList).toContain('min-h-11');
    const languages = [...page.querySelectorAll('header button')];
    expect(languages).toHaveLength(2);
    for (const language of languages) {
      expect([...language.classList]).toEqual(expect.arrayContaining(['min-h-11', 'min-w-11']));
    }
  });
});
