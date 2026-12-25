// @vitest-environment jsdom
import { switchLocale } from '@site/i18n/i18n.setup';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it } from 'vitest';
import { HomePage } from './HomePage';

describe('HomePage', () => {
  beforeAll(async () => {
    await switchLocale('fr');
  });

  it('goes from the name of the game straight to its buttons', () => {
    const page = document.createElement('div');
    page.innerHTML = renderToStaticMarkup(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );
    const intro = page.querySelector('h1')?.closest('section');
    expect(intro?.textContent).toBe('Banana Rush');
    expect(intro?.nextElementSibling?.tagName).toBe('BUTTON');
  });
});
