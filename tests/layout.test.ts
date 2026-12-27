import { describe, expect, test } from "vitest";
import { answerBox, type Block } from "../convex/lib/layout";
import blocks from "./fixtures-aiims-parse.json";
import synthetic from "./fixtures-synthetic-parse.json";
import synthTruth from "./fixtures-synthetic-truth.json";

// Real Sarvam document reader output for the AIIMS form (pre-event spike).
const all = blocks as Block[];
const find = (s: string) => all.find((b) => b.text.includes(s))!;

describe("answerBox on a real form", () => {
  test("a label alone on the left gets the blank up to the next block on the line", () => {
    const b = answerBox(find("Name of applicant"), "Name of applicant", [], all)!;
    expect(b[0]).toBeGreaterThan(0.2);
    expect(b[2]).toBeLessThan(0.58); // stops before "Age: Sex:" at x=0.578
  });
  test("two labels in one block split into two boxes", () => {
    const blk = find("Age: Sex:");
    const age = answerBox(blk, "Age", ["Sex"], all)!;
    const sex = answerBox(blk, "Sex", ["Age"], all)!;
    expect(age[2]).toBeLessThan(sex[0]);
    expect(sex[2]).toBeLessThanOrEqual(0.95);
  });
  test("an underline inside the block bounds the box", () => {
    const blk = find("Date of admission");
    const d = answerBox(blk, "Date of admission", ["Dept."], all)!;
    const dept = answerBox(blk, "Dept.", ["Date of admission"], all)!;
    expect(d[2]).toBeLessThan(dept[0]);
    expect(dept[2]).toBeLessThan(find("Bed No").box[0]); // runs on past the short underline, stops before "Bed No"
  });
  test("a label that is not in the block, or has no room, gets no box", () => {
    expect(answerBox(find("Diagnosis"), "Nonexistent", [], all)).toBeNull();
    expect(answerBox(find("Signature of the Applicant"), "Signature of the Applicant", [], all)).toBeNull();
  });
});

describe("answerBox against ground truth (synthetic form, boxes known)", () => {
  // Truth from the spike's generated form; the reader's blocks are real Sarvam output for it.
  const syn = synthetic as Block[];
  const truth: Record<string, number[]> = JSON.parse(JSON.stringify(synthTruth));
  const iou = (a: number[], b: number[]) => {
    const ix = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])), iy = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const i = ix * iy;
    return i / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - i);
  };
  test("every label gets a box overlapping the true blank", () => {
    const scores = Object.entries(truth).map(([label, box]) => {
      const blk = syn.find((b) => b.text.startsWith(label))!;
      const got = answerBox(blk, label, [], syn);
      return got ? iou(got, box) : 0;
    });
    expect(Math.min(...scores)).toBeGreaterThan(0.5);
  });
});
