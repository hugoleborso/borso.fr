/**
 * @Blueprint row-send-type
 * @BlueprintName Row Send Type
 * @BlueprintUsage Use as the return type of a mutation hook that one screen calls for several rows.
 * @BlueprintDescription Exposes the promise of each send and nothing else. TanStack Query keeps one `isPending`, one `error` and one `variables` per hook, those of the latest send, so a row that reads them shows the state of another one. The type leaves them out, and reading one no longer compiles. The caller keeps the row beside its own promise, and a row asks `useMutationState` whether its own send is still leaving.
 */
export interface RowSend<Variables> {
  readonly mutateAsync: (variables: Variables) => Promise<unknown>;
}
