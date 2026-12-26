import { keepOrRecreateLocalSchema } from '@borso/shared/persistence/database/local-schema';

await keepOrRecreateLocalSchema('banana-rush', import.meta.url);
