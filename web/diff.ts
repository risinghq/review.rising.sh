export interface Piece {
  text: string;
  changed: boolean;
}

function push(pieces: Piece[], text: string, changed: boolean) {
  const last = pieces.at(-1);
  if (last?.changed === changed) last.text += text;
  else pieces.push({ text, changed });
}

/** The length of the longest common subsequence of every pair of suffixes. */
function commonLengths(a: string[], b: string[]) {
  const common = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      common[i]![j] = a[i] === b[j] ? common[i + 1]![j + 1]! + 1 : Math.max(common[i + 1]![j]!, common[i]![j + 1]!);
  return common;
}

/** Marks in each text the words the other one lacks. */
export function wordDiff(left: string, right: string): [Piece[], Piece[]] {
  const a = left.split(/(\s+)/);
  const b = right.split(/(\s+)/);
  const common = commonLengths(a, b);
  const pieces: [Piece[], Piece[]] = [[], []];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      push(pieces[0], a[i++]!, false);
      push(pieces[1], b[j++]!, false);
    } else if (j >= b.length || (i < a.length && common[i + 1]![j]! >= common[i]![j + 1]!)) push(pieces[0], a[i++]!, true);
    else push(pieces[1], b[j++]!, true);
  }
  return pieces;
}
