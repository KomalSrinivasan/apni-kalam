import { describe, expect, test } from "vitest";
import { answerBox, type Block } from "../convex/lib/layout";
import blocks from "./fixtures-aiims-parse.json";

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
