/** Hues far enough from teal (main action) and red (errors) to not be read as either. */
const HUES = [60, 105, 150, 255, 300, 340];

/** The first letters of a name's first and last word, or of an email's local part; "?" if there are none. */
export function initialsOf(name: string): string {
  const clean = name.trim().normalize("NFC");
  const words = (
    /^\S+@\S+$/.test(clean)
      ? clean.slice(0, clean.indexOf("@")).split(/[._+-]+/)
      : clean.split(/\s+/)
  ).filter((word) => /^[\p{L}\p{N}]/u.test(word));
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return (
    picked.map((word) => Array.from(word)[0].toUpperCase()).join("") || "?"
  );
}

/** The colour of a name: the same name always gets the same one. */
export function hueOf(name: string): number {
  let hash = 0;
  for (const char of name.trim().toLowerCase())
    hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return HUES[hash % HUES.length];
}
