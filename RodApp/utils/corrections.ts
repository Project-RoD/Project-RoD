// Finds out what is different between what you wrote and the right sentence, and where every word stands in both.

/** A correction as the backend saves it. */
export type SavedCorrection = { messageId: number; said: string; right: string; reason: string };

export type Word = {
  /** As you wrote it. null if the word was missing. STAR marks the place where something is missing */
  said: string | null;
  /** As it should be. null if there was a word too much */
  right: string | null;
  isMistake: boolean;
};

export type Correction = {
  /** The same words can be in both lists, but in another order */
  said: Word[];
  right: Word[];
  reason: string;
  /** More than half is different. Then the message isn't coloured, and only gets a star at the end */
  isWhole: boolean;
};

export const STAR = '✦';

const isLetter = (sign: string) => sign.toLowerCase() !== sign.toUpperCase() || /\d/.test(sign);

/** Only the word itself: no capital letters, and no punctuation or emojis around it. */
function plain(word: string): string {
  let start = 0, end = word.length;
  while (start < end && !isLetter(word[start])) start++;
  while (end > start && !isLetter(word[end - 1])) end--;
  return word.slice(start, end).toLowerCase();
}

/** Punctuation that stands alone, like a dash or an emoji, belongs to the word before it. */
function toWords(text: string): string[] {
  const words: string[] = [];
  for (const word of text.trim().split(/\s+/)) {
    if (words.length && !plain(word)) words[words.length - 1] += ` ${word}`;
    else words.push(word);
  }
  return words;
}

/** What to show for a correction, or null if only capital letters or punctuation differ. */
export function compare({ said: from, right: to, reason }: Omit<SavedCorrection, 'messageId'>): Correction | null {
  const before = toWords(from);
  const after = toWords(to);
  const same = longestInCommon(before.map(plain), after.map(plain));

  const said: Word[] = [];
  const right: Word[] = [];
  const gaps: { tooMuch: Word[]; missing: Word[]; end: number }[] = []; // Between the words that are the same
  let i = 0, j = 0;
  for (const [nextI, nextJ] of [...same, [before.length, after.length]]) {
    const tooMuch = before.slice(i, nextI).map((word): Word => ({ said: word, right: null, isMistake: true }));
    const missing = after.slice(j, nextJ).map((word): Word => ({ said: null, right: word, isMistake: true }));
    said.push(...tooMuch);
    right.push(...missing);
    gaps.push({ tooMuch, missing, end: said.length });
    if (nextI < before.length) {
      const word = { said: before[nextI], right: after[nextJ], isMistake: false };
      said.push(word);
      right.push(word);
    }
    i = nextI + 1;
    j = nextJ + 1;
  }

  // A word that is too much in one place and missing in another has only moved
  let moved = 0;
  for (const { tooMuch } of gaps) {
    for (const word of [...tooMuch]) {
      const target = gaps.find(({ missing }) => missing.some((other) => plain(other.right!) === plain(word.said!)));
      if (!target) continue;
      const other = target.missing.find((one) => plain(one.right!) === plain(word.said!))!;
      word.right = other.right;
      right[right.indexOf(other)] = word;
      target.missing.splice(target.missing.indexOf(other), 1);
      tooMuch.splice(tooMuch.indexOf(word), 1);
      moved++;
    }
  }

  const changed = gaps.reduce((sum, { tooMuch, missing }) => sum + Math.max(tooMuch.length, missing.length), moved);
  if (!changed) return null;
  if (changed > Math.max(before.length, after.length) / 2) {
    return {
      said: [...before.map((word) => ({ said: word, right: null, isMistake: false })), star()],
      right: after.map((word) => ({ said: null, right: word, isMistake: true })),
      reason,
      isWhole: true,
    };
  }

  markSwapped(said, right);
  // From the end, so the places of the gaps before it stay right
  for (const { tooMuch, missing, end } of [...gaps].reverse()) {
    if (missing.length && !tooMuch.length) said.splice(end, 0, star());
  }
  return { said, right, reason, isWhole: false };
}

const star = (): Word => ({ said: STAR, right: null, isMistake: true });

/** When a word has only moved past one other word, they have swapped places, so both are marked. */
function markSwapped(said: Word[], right: Word[]) {
  const stays = (word: Word) => word.said !== null && word.right !== null;
  const from = said.filter(stays);
  const to = right.filter(stays);
  for (const word of from.filter(({ isMistake }) => isMistake)) {
    const passed = from.filter((other) => (
      (from.indexOf(other) < from.indexOf(word)) !== (to.indexOf(other) < to.indexOf(word))
    )).filter((other) => other !== word);
    if (passed.length === 1) passed[0].isMistake = true;
  }
}

/** The places of the words that are the same in both, in the same order. */
function longestInCommon(a: string[], b: string[]): [number, number][] {
  const length = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      length[i][j] = a[i] === b[j] ? length[i + 1][j + 1] + 1 : Math.max(length[i + 1][j], length[i][j + 1]);
    }
  }
  const found: [number, number][] = [];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) found.push([i++, j++]);
    else if (length[i + 1][j] >= length[i][j + 1]) i++;
    else j++;
  }
  return found;
}

export type Size = { width: number; height: number };
export type Piece = Size & {
  /** The room before it, when it isn't the first on a line */
  space: number;
  /** Stays on the line even if it's full. For a star, which never stands alone at the start of a line */
  hangs?: boolean;
};

/** Puts words on lines, as in ordinary text. */
export function placeWords(pieces: Piece[], maxWidth: number) {
  const places: { left: number; top: number }[] = [];
  let left = 0, top = 0, lineHeight = 0, right = 0, wraps = false;
  for (const { width, height, space, hangs } of pieces) {
    if (left > 0 && !hangs && left + space + width > maxWidth) {
      top += lineHeight;
      left = 0;
      lineHeight = 0;
      wraps = true;
    }
    if (left > 0) left += space;
    places.push({ left, top });
    left += width;
    right = Math.max(right, left);
    lineHeight = Math.max(lineHeight, height);
  }
  return {
    places,
    height: top + lineHeight,
    /** Text on more than one line takes up all the room it can get */
    width: wraps ? Math.max(maxWidth, right) : right,
    /** Where the longest line ends */
    right,
  };
}
