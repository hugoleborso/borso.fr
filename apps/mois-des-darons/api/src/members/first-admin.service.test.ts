import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const findParameter = vi.fn<(parameterName: string) => Promise<string | null>>();

vi.mock('../helpers/secrets/parameter-store.adapter', () => ({ findParameter }));

const PARAMETER_NAME = '/mois-des-darons/first-admin-pseudo';

async function importService() {
  vi.resetModules();
  return await import('./first-admin.service');
}

// @FollowsBlueprint test-back-e2e
describe('findFirstAdminKey', () => {
  beforeEach(() => {
    findParameter.mockReset();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.stubEnv('FIRST_ADMIN_PSEUDO', '');
    vi.stubEnv('FIRST_ADMIN_PARAMETER', '');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('reads the invented pseudo of a preview without calling the parameter store', async () => {
    vi.stubEnv('FIRST_ADMIN_PSEUDO', 'Chef Atelier');
    const service = await importService();
    expect(await service.findFirstAdminKey()).toBe('chef atelier');
    expect(findParameter).not.toHaveBeenCalled();
  });

  it('names nobody when the stage sets neither variable', async () => {
    const service = await importService();
    expect(await service.findFirstAdminKey()).toBeNull();
  });

  it('reads the parameter in production, once a minute at most', async () => {
    vi.stubEnv('FIRST_ADMIN_PARAMETER', PARAMETER_NAME);
    findParameter.mockResolvedValueOnce('Papa Poule').mockResolvedValueOnce('Mamie Gâteau');
    const service = await importService();
    expect(await service.findFirstAdminKey()).toBe('papa poule');
    vi.setSystemTime(Date.now() + 59_000);
    expect(await service.findFirstAdminKey()).toBe('papa poule');
    expect(findParameter).toHaveBeenCalledExactlyOnceWith(PARAMETER_NAME);
    vi.setSystemTime(Date.now() + 2_000);
    expect(await service.findFirstAdminKey()).toBe('mamie gâteau');
  });

  it('runs without a first admin when the parameter cannot be read, and tries again next time', async () => {
    vi.stubEnv('FIRST_ADMIN_PARAMETER', PARAMETER_NAME);
    findParameter.mockResolvedValueOnce(null).mockResolvedValueOnce('Papa Poule');
    const service = await importService();
    expect(await service.findFirstAdminKey()).toBeNull();
    expect(await service.findFirstAdminKey()).toBe('papa poule');
  });
});
