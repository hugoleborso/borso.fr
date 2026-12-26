import { keepOrRecreateLocalSchema } from '@borso/shared/persistence/database/local-schema';

await keepOrRecreateLocalSchema('last-loop-lepin', import.meta.url);
process.stdout.write('[dev:db] test sign-in as organiser@last-loop-lepin.test on /compte\n');
