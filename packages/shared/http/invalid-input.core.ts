export interface ValidationOutcome {
  readonly success: boolean;
}

// @FollowsBlueprint core-failure-to-response
export function buildInvalidInputRefusal<Code>(
  Refusal: new (code: Code) => Error,
  code: NoInfer<Code>,
): (outcome: ValidationOutcome) => void {
  return (outcome) => {
    if (!outcome.success) throw new Refusal(code);
  };
}
