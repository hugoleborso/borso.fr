/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest';
import { createRegistrationContext } from './registration-context.adapter';

interface RegistrationInput {
  readonly name: string;
}

// @FollowsBlueprint test-node-adapter
describe('createRegistrationContext', () => {
  it('hands the input of the running registration to code called inside it', async () => {
    const context = createRegistrationContext<RegistrationInput>();
    const seen = await context.run({ name: 'anna' }, async () => {
      await Promise.resolve();
      return context.getInput().name;
    });
    expect(seen).toBe('anna');
  });

  it('keeps two registrations running at once apart', async () => {
    const context = createRegistrationContext<RegistrationInput>();
    const [first, second] = await Promise.all([
      context.run({ name: 'first' }, async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        return context.getInput().name;
      }),
      context.run({ name: 'second' }, async () => await Promise.resolve(context.getInput().name)),
    ]);
    expect([first, second]).toEqual(['first', 'second']);
  });

  it('remembers the user a registration created, for the caller to undo it on failure', async () => {
    const context = createRegistrationContext<RegistrationInput>();
    const created = await context.run({ name: 'anna' }, async () => {
      expect(context.findCreatedUserId()).toBeNull();
      context.recordCreatedUserId('user-1');
      try {
        await Promise.reject(new Error('passkey not stored'));
      } catch {
        return context.findCreatedUserId();
      }
      return null;
    });
    expect(created).toBe('user-1');
  });

  it('refuses to read or record outside a registration, and finds no created user there', () => {
    const context = createRegistrationContext<RegistrationInput>();
    expect(() => context.getInput()).toThrow('no passkey registration is running in this request');
    expect(() => {
      context.recordCreatedUserId('user-1');
    }).toThrow('no passkey registration is running in this request');
    expect(context.findCreatedUserId()).toBeNull();
  });
});
