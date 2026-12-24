import {
  keepOrRecreateLocalSchema,
  requireDatabaseUrl,
} from '@borso/shared/persistence/database/local-schema';
import { MIGRATIONS_DIRECTORY } from './setup-postgres';

const outcome = await keepOrRecreateLocalSchema(
  requireDatabaseUrl('archipel'),
  MIGRATIONS_DIRECTORY,
);
process.stdout.write(
  outcome === 'kept'
    ? '[dev:db] migrations unchanged, so the local data is kept; scripts/local-postgres.sh wipe archipel empties it\n'
    : '[dev:db] migrations applied to an empty database\n',
);
