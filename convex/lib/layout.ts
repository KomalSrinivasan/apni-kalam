// Where to write each answer on an unseen form, from the label blocks Sarvam's document reader returns.
// The model only names which labels are fields; this code decides the box, so a box always sits next to a real label.

export type Block = { id: string; text: string; box: [number, number, number, number] }; // box: x0, y0, x1, y1 as page fractions
export type Box = [number, number, number, number];

const RIGHT_MARGIN = 0.95;
const GAP = 0.004;

/** Same text line: vertical centres within half a block height. */
const sameLine = (a: Box, b: Box) => Math.abs((a[1] + a[3]) / 2 - (b[1] + b[3]) / 2) < Math.max(a[3] - a[1], b[3] - b[1]) / 2;

/**
 * Answer box for `label` inside `block`: from the end of the label to the next label in the same block,
 * else to the end of any underline that follows it inside the block, else to the next block on the line or the margin.
 * `others` are the other labels the model chose in the same block, so "Age: Sex:" splits into two boxes.
 * x positions inside a block are estimated by character offset (blocks are single lines of one font).
 */
export function answerBox(block: Block, label: string, others: string[], all: Block[]): Box | null {
  const t = block.text.replace(/\n/g, " ");
  const lower = t.toLowerCase();
  const at = lower.indexOf(label.toLowerCase());
  if (at < 0) return null;
  const [bx0, by0, bx1, by1] = block.box;
  const w = bx1 - bx0;
  let end = at + label.length;
  while (end < t.length && /[:.\s]/.test(t[end])) end++; // skip "Name:" punctuation and spaces
  const later = others.map((o) => lower.indexOf(o.toLowerCase(), end)).filter((i) => i >= end).sort((a, b) => a - b);
  const earlier = others.some((o) => { const i = lower.indexOf(o.toLowerCase()); return i >= 0 && i < at; });
  const rest = t.slice(end);
  const rightOnLine = all
    .filter((b) => b.id !== block.id && b.box[0] > bx0 + w / 2 && sameLine(b.box, block.box))
    .sort((a, b) => a.box[0] - b.box[0])[0];

  let x0: number, x1: number;
  if (later.length || earlier) {
    // Several labels share the block. Underlines are characters, so offsets map to x; otherwise the blank between
    // labels is missing from the text: place the first label from the left and later ones from the right.
    const underlined = /_{3,}/.test(t);
    const cw = underlined ? w / t.length : charWidth(all);
    const xAt = (i: number) => (underlined || !earlier ? bx0 + cw * i : bx1 - cw * (t.length - i));
    x0 = xAt(end);
    if (later.length) x1 = (underlined ? bx0 + cw * later[0] : bx1 - cw * (t.length - later[0])) - GAP;
    else x1 = (rightOnLine?.box[0] ?? RIGHT_MARGIN) - GAP;
  } else if (BLANK.test(rest)) {
    // The block holds the label and its blank. Blanks are drawn wider than their character count,
    // so place the label by a typical character width and give the blank the rest of the block.
    x0 = Math.min(bx0 + charWidth(all) * end, bx1 - MIN_WIDTH);
    x1 = CELLS.test(rest) ? bx1 : Math.max(bx1, (rightOnLine?.box[0] ?? RIGHT_MARGIN) - GAP);
  } else if (rightOnLine?.text.trim() === "<no_text>") {
    return rightOnLine.box.map(round) as Box; // the reader saw an empty box right after the label: that is the blank
  } else {
    x0 = bx1;
    x1 = (rightOnLine?.box[0] ?? RIGHT_MARGIN) - GAP;
  }
  if (x1 - x0 < MIN_WIDTH) return null; // no room to write: the model picked something that is not a blank
  return [round(x0 + GAP), round(by0), round(x1), round(by1)];
}

const BLANK = /[_☐□]{2,}/;
const CELLS = /[☐□]{2,}/;
const MIN_WIDTH = 0.05;

/** Median width per character over short plain-text blocks on the page. */
function charWidth(all: Block[]): number {
  const ws = all
    .filter((b) => b.text.length >= 5 && b.text.length <= 40 && !/_{3,}|[☐□]|\n|<no_text>/.test(b.text))
    .map((b) => (b.box[2] - b.box[0]) / b.text.length)
    .sort((a, b) => a - b);
  return ws.length ? ws[Math.floor(ws.length / 2)] : 0.008;
}

const round = (n: number) => Math.round(n * 10000) / 10000;
