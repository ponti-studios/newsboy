export interface PunchlinePuzzle {
  quip: string;
  cipher: string;
  clue: { cipher: string; plain: string };
}

/** What the browser gets: everything but the quip. */
export interface PublicPunchline {
  dateKey: string;
  id: string;
  cipher: string;
  clue: PunchlinePuzzle["clue"];
}
