import {
  keepOrRecreateLocalSchema,
  requireDatabaseUrl,
} from '@borso/shared/persistence/database/local-schema';
import { MIGRATIONS_DIRECTORY } from './setup-postgres';

const outcome = await keepOrRecreateLocalSchema(
  requireDatabaseUrl('last-loop-lepin'),
  MIGRATIONS_DIRECTORY,
);
process.stdout.write(
  outcome === 'kept'
    ? '[dev:db] migrations unchanged, so the local data is kept; scripts/local-postgres.sh wipe last-loop-lepin empties it\n'
    : '[dev:db] migrations applied to an empty database\n',
);
process.stdout.write('[dev:db] test sign-in as organiser@last-loop-lepin.test on /compte\n');
