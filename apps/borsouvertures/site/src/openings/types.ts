// @FollowsBlueprint domain-types-module
export interface Opening {
  id: string;
  name: string;
  ecoCodes: string[];
  variations: Variation[];
}

export interface Variation {
  id: string;
  name: string;
  lines: Line[];
}

export interface NamedLine {
  name: string;
  movesUci: string[];
}

export interface Line extends NamedLine {
  id: string;
  eco: string;
  movesSan: string[];
}

export interface NamedOpening<BookLine extends NamedLine = NamedLine> {
  id: string;
  name: string;
  variations: { lines: BookLine[] }[];
}
