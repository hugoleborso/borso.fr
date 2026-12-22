import { buildTrainingCardId, type TrainingCardKind } from '@domain/review-event.core';
import type { Side } from '@/state/persistedState.utils';
import type {
  Skill,
  TextRef,
  TrainingBoard,
  TrainingCard,
  TrainingSource,
  TrainingStep,
} from './training-card.types';

const STUB_RATING = 1100;

function say(english: string, french: string): TextRef {
  return { kind: 'content', text: { en: english, fr: french } };
}

function board(fen: string, orientation: Side, introMoveUci: string | null = null): TrainingBoard {
  return { fen, orientation, introMoveUci, arePiecesHidden: false };
}

function choose(
  prompt: TextRef,
  answer: TextRef,
  others: readonly TextRef[],
  feedback: TextRef | null = null,
): TrainingStep {
  return {
    kind: 'choice',
    prompt,
    choices: [answer, ...others].map((label, index) => ({ id: `choice-${index}`, label })),
    answerId: 'choice-0',
    feedback,
  };
}

function play(prompt: TextRef, solutionUci: string[], accepted: string[] = []): TrainingStep {
  return {
    kind: 'moves',
    prompt,
    solutionUci,
    acceptedFirstMovesUci: accepted,
    feedback: null,
  };
}

function card(
  skill: Skill,
  kind: TrainingCardKind,
  subject: string,
  content: Pick<TrainingCard, 'board' | 'steps' | 'explanation'>,
): TrainingCard {
  return {
    cardId: buildTrainingCardId(kind, `stub-${subject}`),
    skill,
    rating: STUB_RATING,
    sourceUrl: null,
    ...content,
  };
}

const MATE_ON_F7 = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
const DOUBLED_ROOKS = '1r4k1/5ppp/8/8/8/8/4RPPP/4R1K1 b - - 0 1';
const QUEEN_AND_KING = '7k/8/6K1/8/8/8/8/Q7 w - - 0 1';
const LUCENA = '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1';
const ISOLATED_PAWN = 'r1bq1rk1/pp2bppp/2n1pn2/8/2BP4/2N2N2/PP3PPP/R1BQ1RK1 w - - 0 10';
const ITALIAN = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3';
const FRENCH = 'rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';

const FIND_THE_BEST_MOVE = say('Find the best move', 'Trouve le meilleur coup');

const CARDS_BY_SKILL: Record<Skill, readonly TrainingCard[]> = {
  tactics: [
    card('tactics', 'tactic', 'doubled-rooks', {
      board: board(DOUBLED_ROOKS, 'white', 'b8a8'),
      steps: [play(FIND_THE_BEST_MOVE, ['e2e8', 'a8e8', 'e1e8'])],
      explanation: null,
    }),
    card('tactics', 'tactic', 'mate-on-f7', {
      board: board(MATE_ON_F7, 'white'),
      steps: [play(FIND_THE_BEST_MOVE, ['h5f7'])],
      explanation: null,
    }),
    card('tactics', 'tactic', 'queen-mate', {
      board: board(QUEEN_AND_KING, 'white'),
      steps: [play(FIND_THE_BEST_MOVE, ['a1a8'], ['a1g7'])],
      explanation: say(
        'The king guards the escape squares and the queen gives mate.',
        'Le roi garde les cases de fuite et la dame donne le mat.',
      ),
    }),
  ],
  endgames: [
    card('endgames', 'endgame', 'lucena', {
      board: board(LUCENA, 'white'),
      steps: [
        play(say('Chase the king away', 'Éloigne le roi'), ['c1d1']),
        choose(
          say('What comes next?', 'Que faire ensuite ?'),
          say('Build a bridge with the rook', 'Construire un pont avec la tour'),
          [
            say('Trade the rooks', 'Échanger les tours'),
            say('Bring the king back', 'Ramener le roi'),
            say('Wait for a draw', 'Attendre la nulle'),
          ],
        ),
      ],
      explanation: say(
        'This is the Lucena position. The rook goes to the fourth rank and hides the king from the checks.',
        'C’est la position de Lucena. La tour vient sur la quatrième rangée et cache le roi des échecs.',
      ),
    }),
  ],
  openings: [
    card('openings', 'pattern', 'italian-name', {
      board: board(ITALIAN, 'white'),
      steps: [
        choose(
          say('Which opening is this?', 'Quelle est cette ouverture ?'),
          say('Italian Game', 'Partie italienne'),
          [
            say('Ruy Lopez', 'Partie espagnole'),
            say('Scotch Game', 'Partie écossaise'),
            say('Vienna Game', 'Partie viennoise'),
          ],
        ),
      ],
      explanation: null,
    }),
    card('openings', 'pattern', 'french-name', {
      board: board(FRENCH, 'white'),
      steps: [
        choose(
          say('Which opening is this?', 'Quelle est cette ouverture ?'),
          say('French Defence', 'Défense française'),
          [
            say('Caro-Kann Defence', 'Défense Caro-Kann'),
            say('Sicilian Defence', 'Défense sicilienne'),
            say('Scandinavian Defence', 'Défense scandinave'),
          ],
        ),
      ],
      explanation: null,
    }),
  ],
  patterns: [
    card('patterns', 'pattern', 'isolated-pawn', {
      board: board(ISOLATED_PAWN, 'white'),
      steps: [
        choose(
          say('What type of position is this?', 'Quel est ce type de position ?'),
          say('Isolated queen pawn', 'Pion dame isolé'),
          [
            say('Minority attack', 'Attaque de minorité'),
            say('Opposite castling', 'Roques opposés'),
            say('Closed centre', 'Centre fermé'),
          ],
        ),
      ],
      explanation: say(
        'White attacks and pushes d5 when it works. Black trades pieces and blocks the pawn on d5.',
        'Les Blancs attaquent et poussent d5 quand ça marche. Les Noirs échangent les pièces et bloquent le pion en d5.',
      ),
    }),
  ],
  strategy: [
    card('strategy', 'strategy', 'isolated-pawn-plan', {
      board: board(ISOLATED_PAWN, 'white'),
      steps: [
        choose(
          say('What is White’s best plan?', 'Quel est le meilleur plan des Blancs ?'),
          say(
            'Keep the pieces and aim at the black king, then push d5',
            'Garder les pièces, viser le roi noir, puis pousser d5',
          ),
          [
            say(
              'Trade every piece to reach an endgame quickly',
              'Échanger toutes les pièces pour arriver vite en finale',
            ),
            say(
              'Push the a and b pawns to win space on the queenside',
              'Pousser les pions a et b pour gagner de l’espace à l’aile dame',
            ),
            say(
              'Give up the d4 pawn to open the diagonal',
              'Donner le pion d4 pour ouvrir la diagonale',
            ),
          ],
          say(
            'The pawn on d4 gives space. That space is worth something while the pieces are on.',
            'Le pion en d4 donne de l’espace. Cet espace vaut quelque chose tant que les pièces sont là.',
          ),
        ),
        choose(
          say('Why?', 'Pourquoi ?'),
          say(
            'Because the isolated pawn becomes a target in an endgame',
            'Parce que le pion isolé devient une cible en finale',
          ),
          [
            say('Because Black has no castled king', 'Parce que le roi noir n’a pas roqué'),
            say('Because White is a pawn up', 'Parce que les Blancs ont un pion de plus'),
          ],
        ),
      ],
      explanation: say(
        'With few pieces left, the d4 pawn only needs to be defended. With many pieces, it supports the attack.',
        'Avec peu de pièces, le pion d4 est seulement à défendre. Avec beaucoup de pièces, il soutient l’attaque.',
      ),
    }),
  ],
  words: [
    card('words', 'word', 'zwischenzug', {
      board: null,
      steps: [
        choose(
          say('Zwischenzug', 'Zwischenzug'),
          say(
            'A move played before the expected recapture',
            'Un coup joué avant la reprise attendue',
          ),
          [
            say('A pawn that nobody can stop', 'Un pion que personne ne peut arrêter'),
            say('A position where moving loses', 'Une position où jouer fait perdre'),
            say('A draw by repetition', 'Une nulle par répétition'),
          ],
        ),
      ],
      explanation: say(
        'It is often a check or a threat, so the opponent has to answer it first.',
        'C’est souvent un échec ou une menace, donc l’adversaire doit d’abord y répondre.',
      ),
    }),
  ],
  vision: [
    ...['f6', 'c3', 'h7'].map((square) =>
      card('vision', 'vision', `find-${square}`, {
        board: { ...board(FRENCH, 'white'), arePiecesHidden: true },
        steps: [
          {
            kind: 'squares',
            prompt: say(`Tap ${square}`, `Touche ${square}`),
            answerSquares: [square],
            feedback: null,
          },
        ],
        explanation: null,
      }),
    ),
    card('vision', 'vision', 'knight-b1', {
      board: board(FRENCH, 'white'),
      steps: [
        {
          kind: 'squares',
          prompt: say(
            'Tap every square the b1 knight can reach',
            'Touche chaque case que le cavalier b1 atteint',
          ),
          answerSquares: ['a3', 'c3'],
          feedback: null,
        },
      ],
      explanation: null,
    }),
  ],
  reflex: [
    card('reflex', 'reflex', 'mate-on-f7', {
      board: board(MATE_ON_F7, 'white'),
      steps: [
        choose(say('How many checks do you have?', 'Combien d’échecs as-tu ?'), say('3', '3'), [
          say('0', '0'),
          say('1', '1'),
          say('2', '2'),
        ]),
        play(say('Now play the move', 'Maintenant, joue le coup'), ['h5f7']),
      ],
      explanation: null,
    }),
  ],
  blunders: [
    card('blunders', 'blunder', 'stub-12', {
      board: board(MATE_ON_F7, 'white'),
      steps: [
        play(say('You missed a better move here', 'Tu as raté un meilleur coup ici'), ['h5f7']),
      ],
      explanation: null,
    }),
  ],
};

function buildStubRequest(skill: Skill): () => Promise<TrainingSource> {
  return () => Promise.resolve({ listCards: () => CARDS_BY_SKILL[skill] });
}

function readEmptySourceRequest(): Promise<TrainingSource> {
  return Promise.resolve({ listCards: () => [] });
}

// @FollowsBlueprint route-suspense-resource
export const readTacticsSourceRequest = buildStubRequest('tactics');
export const readEndgameProblemsSourceRequest = buildStubRequest('endgames');
export const readEndgameLessonsSourceRequest = readEmptySourceRequest;
export const readOpeningsSourceRequest = buildStubRequest('openings');
export const readPatternsSourceRequest = buildStubRequest('patterns');
export const readStrategySourceRequest = buildStubRequest('strategy');
export const readWordsSourceRequest = buildStubRequest('words');
export const readVisionSourceRequest = buildStubRequest('vision');
export const readReflexSourceRequest = buildStubRequest('reflex');
export const readBlundersSourceRequest = buildStubRequest('blunders');
