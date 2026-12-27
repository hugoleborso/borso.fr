import { keepOrRecreateLocalSchema } from '@borso/shared/persistence/database/local-schema';

await keepOrRecreateLocalSchema('archipel', import.meta.url);
