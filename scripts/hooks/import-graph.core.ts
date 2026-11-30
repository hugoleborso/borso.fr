// @FollowsBlueprint utils-pure-module
const RUNTIME_IMPORT = /^(?:import|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s+)?'([^']+)'/gmu;
const RELATIVE_OR_BUILTIN = /^(?:\.{1,2}\/|node:)/u;

export function listRuntimeImports(source: string): string[] {
  return [...source.matchAll(RUNTIME_IMPORT)].flatMap((match) => match.slice(1, 2));
}

export function isPackageImport(specifier: string): boolean {
  return !RELATIVE_OR_BUILTIN.test(specifier);
}
