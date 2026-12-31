// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { PageHeader } from './PageHeader';

function renderHeader(element: JSX.Element): HTMLElement {
  render(<MemoryRouter>{element}</MemoryRouter>);
  const header = screen.getByRole('banner', undefined);
  return header;
}

function listClassesOutsideUpright(isFolded: boolean): readonly (readonly string[])[] {
  const header = renderHeader(
    <PageHeader
      back={{ to: '/setlists', label: 'Setlists' }}
      title="Set au vote"
      isFoldedOnPhone={isFolded}
    >
      <div role="tablist" aria-label="Views" />
    </PageHeader>,
  );
  const classes = [header, ...header.querySelectorAll('*')].map(({ classList }) =>
    [...classList].filter((name) => !name.startsWith('upright-phone:')),
  );
  cleanup();
  return classes;
}

// @FollowsBlueprint test-component-render
describe('PageHeader', () => {
  afterEach(() => {
    cleanup();
  });

  it('stays pinned at the top while the page scrolls', () => {
    const header = renderHeader(<PageHeader title="Members" />);
    expect(header.hasAttribute('data-page-header')).toBe(true);
    expect(header.classList.contains('pinned')).toBe(true);
    expect(header.classList.contains('top-(--failure-notice-height,0px)')).toBe(true);
  });

  it('carries the back link, the title and the actions, with the pinned rows under them', () => {
    const header = renderHeader(
      <PageHeader
        back={{ to: '/band', label: 'Band' }}
        title="Members"
        actions={<button type="button">Act</button>}
      >
        <div role="tablist" aria-label="Views" />
      </PageHeader>,
    );
    expect(within(header).getByRole('link', { name: 'Band' }).getAttribute('href')).toBe('/band');
    expect(within(header).getByRole('tablist', { name: 'Views' })).toBeTruthy();
    expect(within(header).getByRole('button', { name: 'Act' })).toBeTruthy();
  });

  it('wraps a long title rather than running under the actions', () => {
    const header = renderHeader(
      <PageHeader title="Supercalifragilisticexpialidocious" actions={<span>Edit</span>} />,
    );
    const title = within(header).getByRole('heading', { level: 1 });
    expect(title.classList.contains('wrap-anywhere')).toBe(true);
    expect(title.className).not.toMatch(/line-clamp|truncate/);
    const actions = within(header).getByText('Edit').parentElement;
    expect(actions?.classList.contains('shrink-0')).toBe(true);
    expect(title.contains(actions ?? null)).toBe(false);
  });

  it('writes a title past 40 characters whole and smaller on the phone', () => {
    const longTitle = "Don't Stop Believin' (version acoustique longue)";
    const header = renderHeader(<PageHeader title={longTitle} />);
    const title = within(header).getByRole('heading', { level: 1, name: longTitle });
    expect(title.classList.contains('text-title')).toBe(true);
    expect(title.classList.contains('sm:text-display')).toBe(true);
    cleanup();
    const shortHeader = renderHeader(<PageHeader title="Members" />);
    const shortTitle = within(shortHeader).getByRole('heading', { level: 1 });
    expect(shortTitle.classList.contains('text-display')).toBe(true);
  });

  it('writes a title past 120 characters in the size of a text on the phone', () => {
    const longestTitle = 'Une chanson au titre interminable '.repeat(4).trim();
    const header = renderHeader(<PageHeader title={longestTitle} />);
    const title = within(header).getByRole('heading', { level: 1, name: longestTitle });
    expect(title.classList.contains('text-meta')).toBe(true);
    expect(title.classList.contains('sm:text-heading')).toBe(true);
  });

  it('draws no back link and no pinned row when none is given', () => {
    const header = renderHeader(<PageHeader title="Band" />);
    expect(within(header).queryByRole('link')).toBeNull();
    expect(header.children).toHaveLength(1);
  });

  it('changes nothing but the upright phone when it folds, so a phone on its side keeps it whole', () => {
    expect(listClassesOutsideUpright(true)).toEqual(listClassesOutsideUpright(false));
  });

  it('puts the back arrow beside the cover on a low phone with a banner', () => {
    render(
      <MemoryRouter>
        <PageHeader
          title="Slow Burn"
          back={{ to: '/catalog', label: 'Songs' }}
          leading={<span />}
          isBackBesideCover
        >
          <p>Tabs</p>
        </PageHeader>
      </MemoryRouter>,
    );
    expect(screen.getByRole('banner').className).toContain('low-phone-with-strip:flex-wrap');
    const back = screen.getByRole('link', { name: 'Songs' });
    expect(back.className).toContain('low-phone-with-strip:flex-[0_0_2.75rem]');
    expect(screen.getByText('Tabs').parentElement?.className).toContain(
      'low-phone-with-strip:basis-full',
    );
  });
});
