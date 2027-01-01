import type { InferResponseType } from 'hono/client';
import type { api } from '@site/lib/api';

export type Api = (typeof api)['api'];
export type Answer<Endpoint> = InferResponseType<Endpoint, 200>;
export type Created<Endpoint> = InferResponseType<Endpoint, 201>;
