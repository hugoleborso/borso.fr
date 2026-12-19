import { AsyncLocalStorage } from 'node:async_hooks';

interface RegistrationSlot<Input> {
  readonly input: Input;
  createdUserId: string | null;
}

export interface RegistrationContext<Input> {
  readonly run: <Result>(input: Input, work: () => Promise<Result>) => Promise<Result>;
  readonly getInput: () => Input;
  readonly recordCreatedUserId: (userId: string) => void;
  readonly findCreatedUserId: () => string | null;
}

const OUTSIDE_REGISTRATION = 'no passkey registration is running in this request';

// @FollowsBlueprint adapter-external-service
export function createRegistrationContext<Input>(): RegistrationContext<Input> {
  const storage = new AsyncLocalStorage<RegistrationSlot<Input>>();
  const getSlot = (): RegistrationSlot<Input> => {
    const slot = storage.getStore();
    if (slot === undefined) throw new Error(OUTSIDE_REGISTRATION);
    return slot;
  };
  return {
    run: async (input, work) => await storage.run({ input, createdUserId: null }, work),
    getInput: () => getSlot().input,
    recordCreatedUserId: (userId) => {
      getSlot().createdUserId = userId;
    },
    findCreatedUserId: () => storage.getStore()?.createdUserId ?? null,
  };
}
