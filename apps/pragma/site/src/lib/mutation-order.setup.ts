import { type Mutation, MutationCache } from '@tanstack/react-query';

const SCOPE_KEPT_IN_MEMORY = 'audience-writes';

function isKeptInMemory(mutation: Mutation): boolean {
  return mutation.options.scope?.id === SCOPE_KEPT_IN_MEMORY;
}

const MICROTASKS_FROM_CONTINUE_TO_RUN = 5;

async function waitForPausedMutationToRun(): Promise<void> {
  for (let turn = 0; turn < MICROTASKS_FROM_CONTINUE_TO_RUN; turn += 1) await Promise.resolve();
}

// @FollowsBlueprint machine-singleton
export class MutationCacheInFiringOrder extends MutationCache {
  readonly #started = new WeakSet<object>();

  override canRun(mutation: Mutation): boolean {
    if (isKeptInMemory(mutation)) return super.canRun(mutation);
    if (this.#hasEarlierUnstarted(mutation)) return false;
    const isStarting = mutation.state.status === 'pending';
    if (isStarting) this.#noteStart(mutation);
    return true;
  }

  override runNext(mutation: Mutation): Promise<unknown> {
    this.#startNext();
    return super.runNext(mutation);
  }

  #noteStart(mutation: Mutation): void {
    if (!mutation.state.isPaused) this.#started.add(mutation);
    void waitForPausedMutationToRun().then(() => {
      this.#started.add(mutation);
      this.#startNext();
    });
  }

  #isUnstarted(mutation: Mutation): boolean {
    return (
      mutation.state.status === 'pending' &&
      !this.#started.has(mutation) &&
      !isKeptInMemory(mutation)
    );
  }

  #hasEarlierUnstarted(mutation: Mutation): boolean {
    const all = this.getAll();
    return all.slice(0, all.indexOf(mutation)).some((earlier) => this.#isUnstarted(earlier));
  }

  #startNext(): void {
    const next = this.getAll().find((mutation) => this.#isUnstarted(mutation));
    const isNextPaused = next?.state.isPaused === true;
    if (isNextPaused) void next.continue().catch(() => undefined);
  }
}
