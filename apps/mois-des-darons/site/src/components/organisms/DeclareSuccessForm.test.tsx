import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { DeclareSuccessForm } from './DeclareSuccessForm';

vi.mock('../../lib/photo-encoding.adapter', () => ({
  encodePhoto: () => Promise.resolve(new Blob(['jpeg'], { type: 'image/jpeg' })),
}));

const RUN = { id: 'run', title: 'Aller courir', points: 20, isDone: false };
const DENTIST = { id: 'dentist', title: 'Aller chez le dentiste', points: 40, isDone: true };
const PHOTO = new File(['bytes'], 'course.png', { type: 'image/png' });
const UPLOAD = { uploadUrl: 'https://photos.example/one', objectKey: 'proofs/m1/one.jpg' };

function renderForm(taskId: string | null, storeStatus = 200) {
  const requests: string[] = [];
  const bodies: unknown[] = [];
  const store = { status: storeStatus };
  vi.stubGlobal('fetch', (address: string, init: RequestInit) => {
    requests.push(`${init.method ?? ''} ${address}`);
    if (address === UPLOAD.uploadUrl) {
      return Promise.resolve(new Response(null, { status: store.status }));
    }
    bodies.push(typeof init.body === 'string' ? JSON.parse(init.body) : null);
    return Promise.resolve(
      Response.json(address.endsWith('/sign') ? UPLOAD : { success: { id: 's1' } }),
    );
  });
  const onPick = vi.fn();
  const onDeclared = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DeclareSuccessForm
        choices={[RUN, DENTIST]}
        taskId={taskId}
        onPick={onPick}
        onDeclared={onDeclared}
      />
    </QueryClientProvider>,
  );
  return { requests, bodies, store, onPick, onDeclared };
}

beforeEach(() => {
  Object.assign(URL, { createObjectURL: () => 'blob:preview', revokeObjectURL: vi.fn() });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const findSubmit = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: /^(C'est fait|Envoi…)$/ });

// @FollowsBlueprint test-component-render
describe('DeclareSuccessForm', () => {
  it('picks an open task, and offers no button on a task already done', async () => {
    const { onPick } = renderForm(null);
    await userEvent.click(screen.getByRole('button', { name: /Aller courir/u }));
    expect(onPick).toHaveBeenCalledWith('run');
    expect(screen.queryByRole('button', { name: /dentiste/u })).toBeNull();
    expect(screen.getByText('Déjà fait')).toBeTruthy();
  });

  it('declares without a photo, and never asks who may see it', async () => {
    const { bodies, onDeclared } = renderForm('run');
    expect(screen.queryByLabelText('Admins seulement')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: "C'est fait" }));
    await vi.waitFor(() => {
      expect(onDeclared).toHaveBeenCalled();
    });
    expect(bodies).toEqual([{ taskId: 'run', isProofAdminsOnly: false }]);
  });

  it('keeps the photo and the box when the upload fails, then sends the declaration last', async () => {
    const { requests, bodies, store, onDeclared } = renderForm('run', 500);
    await userEvent.upload(screen.getByLabelText('Choisir une photo'), PHOTO);
    const box = screen.getByLabelText<HTMLInputElement>('Admins seulement');
    expect(box.checked).toBe(false);
    await userEvent.click(box);
    await userEvent.click(screen.getByRole('button', { name: "C'est fait" }));

    const retry = await screen.findByRole('button', { name: 'Réessayer' });
    expect(screen.getByRole('img', { name: 'Photo' })).toBeTruthy();
    expect(box.checked).toBe(true);
    expect(requests).toEqual(['POST /api/photos/sign', `PUT ${UPLOAD.uploadUrl}`]);

    store.status = 200;
    await userEvent.click(retry);
    await vi.waitFor(() => {
      expect(onDeclared).toHaveBeenCalled();
    });
    expect(requests.slice(2)).toEqual([
      'POST /api/photos/sign',
      `PUT ${UPLOAD.uploadUrl}`,
      'POST /api/successes',
    ]);
    expect(bodies.at(-1)).toEqual({
      taskId: 'run',
      isProofAdminsOnly: true,
      proofKey: UPLOAD.objectKey,
    });
  });

  it('holds the task being declared until its answer, and leaves another task free', async () => {
    const held: ((response: Response) => void)[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            held.push(resolve);
          }),
      ),
    );
    const client = new QueryClient();
    const drawForm = (taskId: string) => (
      <QueryClientProvider client={client}>
        <DeclareSuccessForm
          choices={[RUN, { ...RUN, id: 'swim', title: 'Aller nager' }]}
          taskId={taskId}
          onPick={vi.fn()}
          onDeclared={vi.fn()}
        />
      </QueryClientProvider>
    );
    const { rerender } = render(drawForm('run'));
    await userEvent.click(findSubmit());
    expect(findSubmit().disabled).toBe(true);
    rerender(drawForm('swim'));
    expect(findSubmit().disabled).toBe(false);
    rerender(drawForm('run'));
    expect(findSubmit().disabled).toBe(true);
    expect(held).toHaveLength(1);
    held[0]?.(Response.json({}, { status: 500 }));
    await vi.waitFor(() => {
      expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Réessayer' }).disabled).toBe(
        false,
      );
    });
  });
});
