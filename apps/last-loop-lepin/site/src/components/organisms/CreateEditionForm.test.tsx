// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import french from '../../i18n/fr.json';
import { i18next } from '../../i18n/i18n';
import { CreateEditionForm } from './CreateEditionForm';

const setup = french.admin.setup;
const NOW = new Date('2027-05-01T10:00:00Z');
const TRACK = '<gpx><trk><trkseg><trkpt lat="45.55" lon="5.78"/></trkseg></trk></gpx>';
const answers: ((response: Response) => void)[] = [];
const sentSlugs: string[] = [];

async function holdCreations(input: string | URL, init?: RequestInit): Promise<Response> {
  const request = new Request(new URL(String(input), 'http://test'), init);
  if (request.method !== 'POST') return Response.json({ edition: null, editions: [] });
  const { slug }: { slug: string } = await request.json();
  sentSlugs.push(slug);
  return new Promise((resolve) => {
    answers.push(resolve);
  });
}

function typeSlug(slug: string): void {
  fireEvent.change(screen.getByLabelText(setup.slug), { target: { value: slug } });
}

beforeEach(async () => {
  await i18next.changeLanguage('fr');
  vi.stubGlobal('fetch', holdCreations);
});

afterEach(() => {
  cleanup();
  answers.length = 0;
  sentSlugs.length = 0;
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-component-render
describe('CreateEditionForm', () => {
  it('waits for its own send while the slug is rewritten, and creates one edition', async () => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <CreateEditionForm
          currentEdition={null}
          titleKey="admin.setup.create-title"
          now={NOW}
          onFailureChange={vi.fn()}
          onCreated={vi.fn()}
        />
      </QueryClientProvider>,
    );
    typeSlug('lepin-2027');
    fireEvent.change(screen.getByLabelText(setup.name), {
      target: { value: 'Lépin 2027' },
    });
    const fileField = container.querySelector<HTMLInputElement>('input[type=file]');
    if (fileField === null) throw new Error('no file field');
    await userEvent.upload(fileField, new File([TRACK], 'lepin.gpx'));
    const button = container.querySelector<HTMLButtonElement>('button[type=submit]');
    if (button?.form == null) throw new Error('no submit button');
    fireEvent.submit(button.form);
    await waitFor(() => {
      expect(sentSlugs).toEqual(['lepin-2027']);
    });
    typeSlug('lepin-2028');
    expect(button.disabled).toBe(true);
    await userEvent.click(button);
    expect(sentSlugs).toEqual(['lepin-2027']);
    await act(async () => {
      answers[0]?.(Response.json({ error: 'slug-taken' }, { status: 409 }));
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(button.disabled).toBe(false);
    });
  });
});
