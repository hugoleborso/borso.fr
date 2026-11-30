export const ACTIVATION_DOCUMENT_SLUGS = [
  'talos/vocal',
  'talos/claude-md',
  'talos/regles',
  'preferences/redaction',
] as const;

export interface ActivationDocument {
  readonly slug: string;
  readonly content: string;
}

export interface LookedUpDocument {
  readonly slug: string;
  readonly content: string | null;
}

export interface Activation {
  readonly documents: readonly ActivationDocument[];
  readonly missing: readonly string[];
  readonly context: string;
}

function isFound(document: LookedUpDocument): document is ActivationDocument {
  return document.content !== null;
}

// @FollowsBlueprint core-projection
export function composeActivation(
  lookedUp: readonly LookedUpDocument[],
  context: string,
): Activation {
  return {
    documents: lookedUp
      .filter(isFound)
      .map((document) => ({ slug: document.slug, content: document.content })),
    missing: lookedUp.filter((document) => !isFound(document)).map((document) => document.slug),
    context,
  };
}
