import {
  keepOrRecreateLocalSchema,
  requireDatabaseUrl,
} from '@borso/shared/persistence/database/local-schema';
import { MIGRATIONS_DIRECTORY } from './setup-postgres';

const outcome = await keepOrRecreateLocalSchema(
  requireDatabaseUrl('banana-rush'),
  MIGRATIONS_DIRECTORY,
);
process.stdout.write(
  outcome === 'kept'
    ? '[dev:db] migrations unchanged, so the local data is kept; scripts/local-postgres.sh wipe banana-rush empties it\n'
    : '[dev:db] migrations applied to an empty database\n',
);
