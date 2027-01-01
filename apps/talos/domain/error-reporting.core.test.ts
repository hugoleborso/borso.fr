import { describe, expect, it } from 'vitest';
import { withoutPrivateContent } from './error-reporting.core';

describe('withoutPrivateContent', () => {
  it('drops the request, the user, the breadcrumbs and the extra data, and keeps the failure', () => {
    const exception = { values: [{ type: 'Error', value: 'boom' }] };

    expect(
      withoutPrivateContent({
        exception,
        tags: { app: 'talos' },
        request: { url: 'https://talos.borso.fr/pages/private', data: '{"text":"secret"}' },
        user: { ip_address: '192.0.2.1' },
        breadcrumbs: [{ message: 'GET /api/pages/private' }],
        extra: { body: 'secret' },
      }),
    ).toStrictEqual({ exception, tags: { app: 'talos' } });
  });
});
