// Two reviews agree when their normalised texts are equal: style commands,
// spacing, braces and `$` do not count as a difference. scripts/transcribe.py
// compares its two readings by the same rule and reads the same noise.json.
import NOISE from "./noise.json";

export function normalise(text: string): string {
  let out = text;
  for (const noise of NOISE) out = out.split(noise).join("");
  return out.replace(/[\s{}$&]+/g, "");
}

export const sameText = (a: string, b: string) => normalise(a) === normalise(b);
