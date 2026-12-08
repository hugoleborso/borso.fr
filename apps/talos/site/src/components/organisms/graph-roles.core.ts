import type { Translate } from './graph-dates.core';

const KNOWN_VERBS = [
  'travaille_chez',
  'travaille_sur',
  'participe_a',
  'comprend',
  'responsable_de',
  'membre_de',
  'client',
  'ami_de',
  'en_couple_avec',
  'frere_soeur_de',
  'cousin_de',
  'parent_de',
  'colocataire_de',
  'a_presente',
  'rend_compte_a',
  'recrute_pour',
  'en_discussion_avec',
  'filiale_de',
  'parrain_de',
  'cofondateur_potentiel',
] as const;

type KnownVerb = (typeof KNOWN_VERBS)[number];

const VERB_WORD_SEPARATOR = /_/g;

function isKnownVerb(verb: string): verb is KnownVerb {
  return KNOWN_VERBS.some((known) => known === verb);
}

function spellVerb(verb: string): string {
  return verb.replaceAll(VERB_WORD_SEPARATOR, ' ');
}

// @FollowsBlueprint core-view-projection
export function selectRoleText(
  verb: string,
  isCentreSource: boolean,
  translate: Translate,
): string {
  if (!isKnownVerb(verb)) return spellVerb(verb);
  return isCentreSource
    ? translate(`graph.role.target.${verb}`)
    : translate(`graph.role.source.${verb}`);
}

export function selectVerbPhrase(verb: string, translate: Translate): string {
  return isKnownVerb(verb) ? translate(`graph.verb.${verb}`) : spellVerb(verb);
}
