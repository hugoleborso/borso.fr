import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { useForm } from './form.hook';

const PHONE_MAX_LENGTH = 32;
const barSchema = z.object({ name: z.string().min(1), phone: z.string().max(PHONE_MAX_LENGTH) });

interface BarProps {
  readonly name?: string;
  readonly phone?: string;
  readonly onSend: () => Promise<void> | void;
}

function BarCopiedFromTheGuide({ name = 'Le Bar', phone = '', onSend }: BarProps): ReactElement {
  const form = useForm({
    defaultValues: { name, phone },
    validators: { onMount: barSchema, onChange: barSchema },
    onSubmit: onSend,
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      {(['name', 'phone'] as const).map((fieldName) => (
        <form.Field key={fieldName} name={fieldName}>
          {(field) => (
            <input
              aria-label={fieldName}
              value={field.state.value}
              onChange={(event) => field.handleChange(event.target.value)}
            />
          )}
        </form.Field>
      ))}
      <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting]}>
        {([canSubmit, isSubmitting]) => (
          <button type="submit" disabled={!canSubmit}>
            {isSubmitting ? '...' : 'Submit'}
          </button>
        )}
      </form.Subscribe>
    </form>
  );
}

const getField = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const pressSubmit = () => fireEvent.click(screen.getByRole('button'));

// @FollowsBlueprint test-component-render
describe('useForm', () => {
  afterEach(cleanup);

  it('names the refused field when the submit button copied from the guide is pressed', async () => {
    const onSend = vi.fn();
    render(<BarCopiedFromTheGuide phone={'0'.repeat(36)} onSend={onSend} />);
    pressSubmit();
    await waitFor(() => expect(getField('phone').validationMessage).toBe('At most 32 characters'));
    expect(document.activeElement).toBe(getField('phone'));
    expect(onSend).not.toHaveBeenCalled();
  });

  it('sends the form once the field is corrected', async () => {
    const onSend = vi.fn();
    render(<BarCopiedFromTheGuide name="" onSend={onSend} />);
    pressSubmit();
    await waitFor(() => expect(getField('name').validationMessage).toBe('Fill this in'));
    fireEvent.change(getField('name'), { target: { value: 'Le Supersonic' } });
    pressSubmit();
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
  });

  it('sends once when the button is pressed twice', async () => {
    const sending = Promise.withResolvers<undefined>();
    const onSend = vi.fn(async () => {
      await sending.promise;
    });
    render(<BarCopiedFromTheGuide onSend={onSend} />);
    pressSubmit();
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
    pressSubmit();
    await act(async () => {
      sending.resolve(undefined);
      await sending.promise;
    });
    expect(onSend).toHaveBeenCalledTimes(1);
  });
});
