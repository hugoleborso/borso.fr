export interface WaiverText {
  readonly version: string;
  readonly locale: 'fr';
  readonly text: string;
}

const WAIVER_2027_01 = `Last Loop Lépin 2027 — Règlement et décharge de responsabilité

1. L'épreuve
Last Loop Lépin est une course de type « backyard ultra » organisée à Lépin-le-Lac par des particuliers, sans association ni but lucratif. Toutes et tous partent ensemble sur la même boucle à chaque heure pleine. Une coureuse ou un coureur qui n'est pas revenu dans l'aire de départ avant l'heure suivante, ou qui ne repart pas au signal, est hors course. La dernière personne à boucler seule un tour complet remporte l'épreuve.

2. Le règlement
- Je prends le départ de chaque boucle depuis l'aire de départ, au signal.
- Je suis le balisage et je ne coupe jamais le parcours.
- J'accepte que mes passages soient enregistrés par les organisateurs, et je pointe moi-même seulement mes propres boucles.
- En relais, une seule personne de l'équipe court chaque boucle, et l'équipe indique qui l'a courue.
- Je respecte les autres coureurs, les bénévoles, les riverains et le milieu naturel. Je ne jette rien.
- Je porte mon dossard de façon visible pendant toute ma course.
- Les organisateurs peuvent arrêter une coureuse ou un coureur dont la santé leur paraît en danger. Je me conforme à leur décision.

3. Les risques
Je sais que l'épreuve se court sur des chemins et des routes ouverts, de jour comme de nuit, au bord d'un lac, par tous les temps, et qu'elle peut durer de nombreuses heures sans sommeil. Je connais les risques d'une telle course : chute, blessure, déshydratation, hypothermie, épuisement, malaise. Je déclare être en bonne santé, m'être entraîné en conséquence, et ne connaître aucune contre-indication à la pratique de la course à pied en compétition. J'emporte l'équipement adapté à la nuit et à la météo, dont une lampe frontale.

4. Licence ou PPS
Lorsque les organisateurs l'exigent pour cette édition, je fournis le numéro d'une licence sportive en cours de validité ou d'un Parcours Prévention Santé (PPS). Le site n'enregistre aucun document, seulement ce numéro.

5. Assurance
Les organisateurs m'informent de mon intérêt à souscrire une assurance individuelle accident couvrant les dommages corporels auxquels peut m'exposer ma participation. Il m'appartient de vérifier mes propres garanties.

6. Décharge
Je participe sous ma propre responsabilité. Je renonce à tout recours contre les organisateurs et les bénévoles pour les dommages que je subirais du fait des risques décrits ci-dessus, sauf faute de leur part.

7. Données personnelles
Ma date de naissance, mon contact d'urgence et mes numéros de téléphone servent seulement à la sécurité de l'épreuve. Ils ne sont transmis à personne et sont supprimés à la demande.

En cochant la case, je déclare avoir lu et accepté ce règlement et cette décharge.`;

export const WAIVER_TEXTS: readonly WaiverText[] = [
  { version: '2027-01', locale: 'fr', text: WAIVER_2027_01 },
];

export const CURRENT_WAIVER_VERSION = '2027-01';

// @FollowsBlueprint core-decision
export function findWaiverText(version: string): WaiverText | null {
  return WAIVER_TEXTS.find((waiver) => waiver.version === version) ?? null;
}
