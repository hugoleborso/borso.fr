function readEnvironmentValue(name: string): unknown {
  const environment: Record<string, unknown> = import.meta.env;
  return environment[name];
}

// @FollowsBlueprint environment-reader
export function readApiBaseSetting(): unknown {
  return readEnvironmentValue('VITE_API_BASE');
}
