export interface TitleLetter {
  id: string;
  order: number;
  letter: string;
}

export interface TitleWord {
  id: string;
  letters: TitleLetter[];
}

// @FollowsBlueprint core-projection
export function listTitleWords(title: string): TitleWord[] {
  let order = -1;
  return title.split(' ').map((word, wordIndex) => ({
    id: `word-${String(wordIndex)}`,
    letters: Array.from(word, (letter) => {
      order += 1;
      return { id: `letter-${String(order)}`, order, letter };
    }),
  }));
}
