import { planConcurrencyRetry } from './concurrency-retry.utils.js';

export async function runRetryingConcurrencyConflicts<Result>(
  work: () => Promise<Result>,
  attempt = 1,
): Promise<Result> {
  try {
    return await work();
  } catch (error) {
    const step = planConcurrencyRetry(error, attempt);
    if (!step.isRetried) throw error;
    await new Promise((resolve) => setTimeout(resolve, step.delayMilliseconds));
    return runRetryingConcurrencyConflicts(work, attempt + 1);
  }
}
