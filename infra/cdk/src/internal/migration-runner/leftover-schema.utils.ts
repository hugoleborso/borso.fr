import { PRODUCTION_SCHEMA_NAME } from '../naming.utils.js';

// @FollowsBlueprint utils-pure-module
export function shouldDropLeftoverBeforeCreate(schemaName: string): boolean {
  return schemaName !== PRODUCTION_SCHEMA_NAME;
}
