/**
 * Bilingual dialogue box: the writer can add " ||| <Chinese>" after each
 * Japanese line. The Japanese part is spoken; the Chinese part is shown in the dialogue box,
 * once per line: a line that echan splits into several takes keeps its first bubble.
 * A line without the separator is spoken and shown as it is.
 */
const SEP = '|||';
const MAX_ENTRIES = 200;
/** @type {Map<string, { show: string, line: number }>} spoken sentence (normalized) -> its line */
const shown = new Map();
let nextLine = 1;

/** Text without tags, spaces and punctuation, for matching a spoken request to its line. */
const norm = (/** @type {string} */ s) =>
  s.replace(/\[[^\]\n]*\]|<[^>\n]*>/g, '').replace(/[\s、。，,．.！!？?…「」『』（）()〜~ー-]/g, '');

/** @param {string} line @returns {{ speak: string, show: string | null, line: number }} */
export function splitDisplay(line) {
  const i = line.indexOf(SEP);
  if (i < 0) return { speak: line, show: null, line: 0 };
  const show = line.slice(i + SEP.length).replace(/\|/g, '').trim();
  return { speak: line.slice(0, i).trimEnd(), show: show || null, line: show ? nextLine++ : 0 };
}

/**
 * @param {string} spoken a request made from the Japanese part
 * @param {string | null} show @param {number} line the id splitDisplay gave the line
 */
export function rememberDisplay(spoken, show, line) {
  if (!show) return;
  const key = norm(spoken);
  if (!key) return;
  shown.delete(key);
  shown.set(key, { show, line });
  if (shown.size > MAX_ENTRIES) shown.delete(/** @type {string} */ (shown.keys().next().value));
}

/**
 * The line to show for a synthesis input (one request, or several packed together),
 * keeping its leading tag, with the ids of the lines it covers; null when no part of it
 * has a remembered line.
 * @param {string} input
 * @returns {{ text: string, lines: number[] } | null}
 */
export function displayFor(input) {
  const lead = /^\[[^\]\n]+\]/.exec(input)?.[0] ?? '';
  const text = norm(input);
  if (!text) return null;
  /** @type {{ at: number, show: string, line: number }[]} */
  const hits = [];
  for (const [key, entry] of shown) {
    const at = text.indexOf(key);
    if (at >= 0 && !hits.some((h) => h.line === entry.line)) hits.push({ at, ...entry });
  }
  if (hits.length === 0) return null;
  hits.sort((a, b) => a.at - b.at);
  return { text: lead + hits.map((h) => h.show).join(' '), lines: hits.map((h) => h.line) };
}

/**
 * A per-reply filter for dialogue-box text: the shown line for an input, or the input
 * itself when it has none; null when every line it covers was shown already.
 * @returns {(input: string) => string | null}
 */
export function displayOnce() {
  /** @type {Set<number>} */
  const seen = new Set();
  return (input) => {
    const d = displayFor(input);
    if (!d) return input;
    if (d.lines.every((l) => seen.has(l))) return null;
    for (const l of d.lines) seen.add(l);
    return d.text;
  };
}

/** For tests. */
export function clearDisplay() {
  shown.clear();
}
