/**
 * @vitest-environment node
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({ send: vi.fn(), regions: new Array<unknown>() }));

vi.mock('@aws-sdk/client-ssm', () => ({
  SSMClient: class {
    send = store.send;
    constructor(settings: { readonly region: string }) {
      store.regions.push(settings.region);
    }
  },
  GetParameterCommand: class {
    constructor(readonly input: unknown) {}
  },
}));

vi.mock('../observability/error-reporting.adapter', () => ({
  findActiveTraceId: () => null,
  traceIncomingRequest: vi.fn(),
  recordAttributesOnActiveSpan: vi.fn(),
}));

const PARAMETER_NAME = '/mois-des-darons/first-admin-pseudo';

async function importFreshModules() {
  vi.resetModules();
  const { findParameter } = await import('./parameter-store.adapter');
  const { runInWideEvent } = await import('../observability/wide-event.setup');
  return { findParameter, runInWideEvent };
}

// @FollowsBlueprint test-node-adapter
describe('findParameter', () => {
  beforeEach(() => {
    store.send.mockReset();
    store.regions.length = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('answers the value of the parameter it names, through one client', async () => {
    vi.stubEnv('AWS_REGION', 'eu-west-1');
    const { findParameter } = await importFreshModules();
    store.send.mockResolvedValue({ Parameter: { Value: 'Papa Poule' } });
    expect(await findParameter(PARAMETER_NAME)).toBe('Papa Poule');
    expect(await findParameter(PARAMETER_NAME)).toBe('Papa Poule');
    expect(store.send).toHaveBeenCalledWith({ input: { Name: PARAMETER_NAME } });
    expect(store.regions).toEqual(['eu-west-1']);
  });

  it('reads the region of the stack when the environment names none', async () => {
    vi.stubEnv('AWS_REGION', undefined);
    const { findParameter } = await importFreshModules();
    store.send.mockResolvedValue({ Parameter: {} });
    expect(await findParameter(PARAMETER_NAME)).toBeNull();
    expect(store.regions).toEqual(['eu-west-3']);
  });

  it('answers nothing for an answer that holds no parameter, which is not a failure', async () => {
    const { findParameter, runInWideEvent } = await importFreshModules();
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    store.send.mockResolvedValue({});

    const value = await runInWideEvent({}, async () => await findParameter(PARAMETER_NAME));

    expect(value).toBeNull();
    const line = String(write.mock.calls[0]?.[0]);
    expect(JSON.parse(line)).toMatchObject({
      'parameter_store.calls': 1,
      'parameter_store.failures': 0,
    });
    expect(line).not.toContain('parameter_store.failed_parameters');
  });

  it('answers nothing for a parameter it cannot read, and names it on the wide event', async () => {
    const { findParameter, runInWideEvent } = await importFreshModules();
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    store.send.mockRejectedValue(new TypeError('access denied'));

    const value = await runInWideEvent({}, async () => await findParameter(PARAMETER_NAME));

    expect(value).toBeNull();
    expect(JSON.parse(String(write.mock.calls[0]?.[0]))).toMatchObject({
      'parameter_store.failed_parameters': [PARAMETER_NAME],
      'parameter_store.failure_types': ['TypeError'],
    });
  });
});
