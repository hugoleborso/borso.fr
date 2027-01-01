/**
 * @vitest-environment node
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildWideEventRun } from '../observability/wide-event.adapter';
import { readSecureParameter } from './parameter-store.client';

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

const PARAMETER_NAME = '/an-app/secret';

const runInWideEvent = buildWideEventRun({ serviceName: 'an-api', recordOnSpan: vi.fn() });

// @FollowsBlueprint test-node-adapter
describe('readSecureParameter', () => {
  beforeEach(() => {
    store.send.mockReset();
    store.regions.length = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('answers the decrypted value of the parameter it names, through one client', async () => {
    vi.stubEnv('AWS_REGION', 'eu-west-1');
    store.send.mockResolvedValue({ Parameter: { Value: 'secret' } });
    expect(await readSecureParameter(PARAMETER_NAME)).toBe('secret');
    expect(await readSecureParameter(PARAMETER_NAME)).toBe('secret');
    expect(store.send).toHaveBeenCalledWith({
      input: { Name: PARAMETER_NAME, WithDecryption: true },
    });
    expect(store.regions).toEqual(['eu-west-1']);
  });

  it('reads the region of the stack when the environment names none', async () => {
    vi.stubEnv('AWS_REGION', undefined);
    store.send.mockResolvedValue({ Parameter: {} });
    expect(await readSecureParameter(PARAMETER_NAME)).toBeUndefined();
    expect(store.regions).toEqual(['eu-west-3']);
  });

  it('answers nothing for an answer that holds no parameter, which is not a failure', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    store.send.mockResolvedValue({});

    const value = await runInWideEvent({}, async () => await readSecureParameter(PARAMETER_NAME));

    expect(value).toBeUndefined();
    const line = String(write.mock.calls[0]?.[0]);
    expect(JSON.parse(line)).toMatchObject({
      'parameter_store.calls': 1,
      'parameter_store.failures': 0,
    });
    expect(line).not.toContain('parameter_store.failed_parameters');
  });

  it('answers nothing for a parameter it cannot read, and names it on the wide event', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    store.send.mockRejectedValue(new TypeError('access denied'));

    const value = await runInWideEvent({}, async () => await readSecureParameter(PARAMETER_NAME));

    expect(value).toBeUndefined();
    expect(JSON.parse(String(write.mock.calls[0]?.[0]))).toMatchObject({
      'parameter_store.failed_parameters': [PARAMETER_NAME],
      'parameter_store.failure_types': ['TypeError'],
    });
  });
});
