// @vitest-environment jsdom
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, expect, it, vi } from 'vitest';
import '@/i18n/i18n';
import { IdeaPanel } from './IdeaPanel';

const WRITTEN_IDEA = {
  positionKey: 'start',
  en: 'Take your share of the centre.',
  fr: 'Prends ta part du centre.',
} as const;

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

// @FollowsBlueprint test-component-render
it('offers the whole idea and its credit when it has a source, even uncut', async () => {
  const sourceUrl = 'https://en.wikipedia.org/wiki/Vienna_Game';
  render(<IdeaPanel idea={{ ...WRITTEN_IDEA, source: 'wikipedia', sourceUrl }} />);
  expect(screen.queryByRole('link')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Read all' }));
  const credit = within(screen.getByRole('dialog')).getByRole('link');
  expect(credit.getAttribute('href')).toBe(sourceUrl);
});

it('offers the whole idea only once its three lines cut it', async () => {
  render(<IdeaPanel idea={WRITTEN_IDEA} />);
  expect(screen.queryByRole('button', { name: 'Read all' })).toBeNull();

  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(100);
  act(() => {
    window.dispatchEvent(new Event('resize'));
  });
  await userEvent.click(screen.getByRole('button', { name: 'Read all' }));
  const sheet = within(screen.getByRole('dialog'));
  sheet.getByText(WRITTEN_IDEA.en);
  expect(sheet.queryByRole('link')).toBeNull();
  await userEvent.click(sheet.getByRole('button', { name: 'Close the idea' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});
