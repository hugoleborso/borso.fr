import type { LocalizedText } from '@/training/training-card.types';

export interface OpeningRecognition {
  lineName: string;
  text: LocalizedText;
}

// @FollowsBlueprint data-module
export const OPENING_RECOGNITIONS: readonly OpeningRecognition[] = [
  {
    lineName: 'Italian Game',
    text: {
      en: 'The white bishop stands on c4 and looks at f7, the weakest square near the black king.',
      fr: 'Le fou blanc est en c4 et regarde f7, la case la plus faible près du roi noir.',
    },
  },
  {
    lineName: 'Ruy Lopez',
    text: {
      en: 'The white bishop goes one square further than in the Italian, to b5, and bothers the c6 knight.',
      fr: "Le fou blanc va une case plus loin que dans l'italienne, en b5, et gêne le cavalier c6.",
    },
  },
  {
    lineName: 'Sicilian Defense',
    text: {
      en: 'Black answers e4 with the c-pawn. The two pawns do not face each other.',
      fr: 'Les Noirs répondent à e4 par le pion c. Les deux pions ne sont pas face à face.',
    },
  },
  {
    lineName: 'French Defense',
    text: {
      en: 'A small step of the e-pawn, to e6. The c8 bishop is shut in behind it.',
      fr: 'Un petit pas du pion e, en e6. Le fou c8 reste enfermé derrière lui.',
    },
  },
  {
    lineName: "Queen's Gambit",
    text: {
      en: 'White has pawns side by side on d4 and c4. The c-pawn offers itself to the d5 pawn.',
      fr: "Les Blancs ont deux pions côte à côte en d4 et c4. Le pion c s'offre au pion d5.",
    },
  },
  {
    lineName: 'Caro-Kann Defense',
    text: {
      en: 'A small step of the c-pawn, to c6, to support d5 without shutting in the c8 bishop.',
      fr: 'Un petit pas du pion c, en c6, pour soutenir d5 sans enfermer le fou c8.',
    },
  },
  {
    lineName: 'Scandinavian Defense',
    text: {
      en: 'Black attacks the e4 pawn on the first move, with a pawn on d5.',
      fr: 'Les Noirs attaquent le pion e4 dès leur premier coup, avec un pion en d5.',
    },
  },
  {
    lineName: 'Scotch Game',
    text: {
      en: 'Both king pawns and one knight each are out, and White opens the centre at once with d4.',
      fr: 'Les deux pions e et un cavalier chacun sont sortis, et les Blancs ouvrent tout de suite le centre par d4.',
    },
  },
  {
    lineName: "King's Gambit",
    text: {
      en: 'A white pawn on f4 on the second move. White offers it to pull the e5 pawn away.',
      fr: 'Un pion blanc en f4 dès le deuxième coup. Les Blancs le donnent pour dévier le pion e5.',
    },
  },
  {
    lineName: "Petrov's Defense",
    text: {
      en: 'The two knights mirror each other on f3 and f6. Black attacks e4 instead of guarding e5.',
      fr: 'Les deux cavaliers se font face en f3 et f6. Les Noirs attaquent e4 au lieu de défendre e5.',
    },
  },
  {
    lineName: 'Vienna Game',
    text: {
      en: 'The knight comes to c3 before f3, so the white f-pawn can still advance.',
      fr: 'Le cavalier sort en c3 avant f3, donc le pion f blanc peut encore avancer.',
    },
  },
  {
    lineName: 'Four Knights Game',
    text: {
      en: 'Count the knights. All four are out, on c3, f3, c6 and f6.',
      fr: 'Compte les cavaliers. Les quatre sont sortis, en c3, f3, c6 et f6.',
    },
  },
  {
    lineName: 'English Opening',
    text: {
      en: 'White starts with the c-pawn. The d and e pawns have not moved.',
      fr: "Les Blancs commencent par le pion c. Les pions d et e n'ont pas bougé.",
    },
  },
  {
    lineName: "Queen's Gambit Declined",
    text: {
      en: 'Black leaves the c4 pawn alone and holds d5 with a pawn on e6.',
      fr: 'Les Noirs ne prennent pas le pion c4 et tiennent d5 avec un pion en e6.',
    },
  },
  {
    lineName: "Queen's Gambit Accepted",
    text: {
      en: 'The black d-pawn has taken on c4. No black pawn is left in the centre.',
      fr: 'Le pion d noir a pris en c4. Il ne reste aucun pion noir au centre.',
    },
  },
  {
    lineName: "King's Indian Defense",
    text: {
      en: 'Black lets White take the centre and plays g6, to put the bishop on g7.',
      fr: 'Les Noirs laissent le centre aux Blancs et jouent g6, pour mettre le fou en g7.',
    },
  },
  {
    lineName: 'Nimzo-Indian Defense',
    text: {
      en: 'The black bishop comes to b4 and pins the c3 knight against the king.',
      fr: 'Le fou noir vient en b4 et cloue le cavalier c3 sur le roi.',
    },
  },
  {
    lineName: 'Pirc Defense',
    text: {
      en: 'The black d-pawn takes one small step, to d6. The knight f6 and the pawn g6 come next.',
      fr: 'Le pion d noir fait un petit pas, en d6. Le cavalier f6 et le pion g6 suivent.',
    },
  },
  {
    lineName: 'Modern Defense',
    text: {
      en: 'Black starts with g6. The bishop goes to g7 before the knight moves.',
      fr: 'Les Noirs commencent par g6. Le fou va en g7 avant que le cavalier sorte.',
    },
  },
  {
    lineName: 'Catalan Opening',
    text: {
      en: 'White has pawns on d4 and c4, then g3. The bishop will rule the long diagonal from g2.',
      fr: 'Les Blancs ont les pions d4 et c4, puis g3. Le fou tiendra la grande diagonale depuis g2.',
    },
  },
  {
    lineName: 'Italian Game: Giuoco Piano',
    text: {
      en: 'The two bishops mirror each other on c4 and c5.',
      fr: 'Les deux fous se font face en c4 et c5.',
    },
  },
  {
    lineName: 'Italian Game: Two Knights Defense',
    text: {
      en: 'The white bishop is on c4 and Black answers with a second knight, on f6.',
      fr: 'Le fou blanc est en c4 et les Noirs répondent par un second cavalier, en f6.',
    },
  },
  {
    lineName: 'Italian Game: Two Knights Defense, Knight Attack',
    text: {
      en: 'The white knight jumps to g5. With the c4 bishop, that makes two attackers on f7.',
      fr: 'Le cavalier blanc saute en g5. Avec le fou c4, cela fait deux attaquants sur f7.',
    },
  },
  {
    lineName: 'Italian Game: Evans Gambit',
    text: {
      en: 'The bishops are on c4 and c5, and White gives the b4 pawn to win time.',
      fr: 'Les fous sont en c4 et c5, et les Blancs donnent le pion b4 pour gagner du temps.',
    },
  },
  {
    lineName: 'French Defense: Advance Variation',
    text: {
      en: 'The white pawn passes to e5 and faces the e6 pawn. The c8 bishop is shut in.',
      fr: 'Le pion blanc passe en e5, face au pion e6. Le fou c8 est enfermé.',
    },
  },
  {
    lineName: 'Caro-Kann Defense: Advance Variation',
    text: {
      en: 'The white pawn passes to e5, but the black e-pawn is still at home, so the c8 bishop can come out.',
      fr: "Le pion blanc passe en e5, mais le pion e noir n'a pas bougé, donc le fou c8 peut sortir.",
    },
  },
  {
    lineName: 'French Defense: Exchange Variation',
    text: {
      en: 'White takes on d5. Once Black takes back with the e-pawn, both sides have the same pawns.',
      fr: 'Les Blancs prennent en d5. Quand les Noirs reprennent du pion e, les deux camps ont les mêmes pions.',
    },
  },
  {
    lineName: 'Caro-Kann Defense: Exchange Variation',
    text: {
      en: 'White takes on d5 while the black pawn is on c6. Black takes back with the c-pawn.',
      fr: 'Les Blancs prennent en d5 alors que le pion noir est en c6. Les Noirs reprennent du pion c.',
    },
  },
  {
    lineName: 'Sicilian Defense: Smith-Morra Gambit',
    text: {
      en: 'Against the c5 pawn, White plays d4 at once, without a knight on f3 first.',
      fr: "Contre le pion c5, les Blancs jouent d4 tout de suite, sans sortir le cavalier en f3 d'abord.",
    },
  },
  {
    lineName: 'Sicilian Defense: Alapin Variation',
    text: {
      en: 'Against the c5 pawn, a small white pawn on c3 prepares d4.',
      fr: 'Contre le pion c5, un petit pion blanc en c3 prépare d4.',
    },
  },
  {
    lineName: 'Sicilian Defense: Najdorf Variation',
    text: {
      en: 'Black has d6, the knight on f6, and the small move a6, which takes b5 from the white pieces.',
      fr: 'Les Noirs ont d6, le cavalier f6, et le petit coup a6 qui interdit b5 aux pièces blanches.',
    },
  },
  {
    lineName: 'Sicilian Defense: Dragon Variation',
    text: {
      en: 'Same start as the Najdorf, but with g6. The black bishop goes to g7, on the long diagonal.',
      fr: 'Même début que la Najdorf, mais avec g6. Le fou noir va en g7, sur la grande diagonale.',
    },
  },
  {
    lineName: 'Sicilian Defense: Closed',
    text: {
      en: 'Against the c5 pawn, White brings the knight to c3 and keeps the centre closed.',
      fr: 'Contre le pion c5, les Blancs sortent le cavalier en c3 et gardent le centre fermé.',
    },
  },
  {
    lineName: 'Sicilian Defense: Grand Prix Attack',
    text: {
      en: 'Against the c5 pawn, White has a knight on c3 and a pawn on f4, ready to attack the king.',
      fr: 'Contre le pion c5, les Blancs ont un cavalier en c3 et un pion en f4, prêts à attaquer le roi.',
    },
  },
  {
    lineName: 'Ruy Lopez: Berlin Defense',
    text: {
      en: 'The white bishop is on b5 and Black ignores it, with a knight on f6 that attacks e4.',
      fr: "Le fou blanc est en b5 et les Noirs l'ignorent, avec un cavalier en f6 qui attaque e4.",
    },
  },
  {
    lineName: 'Vienna Game: Vienna Gambit',
    text: {
      en: "It looks like a King's Gambit, with a white knight already on c3 and a black one on f6.",
      fr: 'On dirait un gambit roi, avec un cavalier blanc déjà en c3 et un noir en f6.',
    },
  },
  {
    lineName: 'French Defense: Winawer Variation',
    text: {
      en: 'Pawns on e6 and d5, and the black bishop on b4 pins the c3 knight.',
      fr: 'Des pions en e6 et d5, et le fou noir en b4 cloue le cavalier c3.',
    },
  },
  {
    lineName: "Queen's Gambit Declined: Albin Countergambit",
    text: {
      en: 'Against c4, Black answers with a second pawn in the centre, on e5.',
      fr: 'Contre c4, les Noirs répondent par un second pion au centre, en e5.',
    },
  },
  {
    lineName: 'Scandinavian Defense: Main Line',
    text: {
      en: 'The black queen took on d5, the c3 knight chased her, and she went to a5.',
      fr: "La dame noire a pris en d5, le cavalier c3 l'a chassée, et elle est partie en a5.",
    },
  },
  {
    lineName: 'Caro-Kann Defense: Two Knights Attack',
    text: {
      en: 'Against c6, White brings both knights out, to c3 and f3, before touching the d-pawn.',
      fr: 'Contre c6, les Blancs sortent les deux cavaliers, en c3 et f3, avant de toucher au pion d.',
    },
  },
];
