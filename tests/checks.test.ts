import { describe, expect, test } from "vitest";
import { amountInWords, checkValue, quoteInTranscript } from "../convex/lib/checks";

describe("quoteInTranscript", () => {
  test("finds the quote across spacing and punctuation", () => {
    expect(quoteInTranscript("98490 12345", "నా నంబర్ 9849012345, సరేనా")).toBe(true);
  });
  test("works on Telugu script", () => {
    expect(quoteInTranscript("లక్ష్మీ దేవి", "నా పేరు లక్ష్మీ దేవి గోరంట్ల")).toBe(true);
  });
  test("rejects words the person never said", () => {
    expect(quoteInTranscript("9849012346", "నా నంబర్ 9849012345")).toBe(false);
    expect(quoteInTranscript("", "anything")).toBe(false);
  });
});

describe("checkValue", () => {
  test("mobile", () => {
    expect(checkValue("mobile", "+91 98490 12345")).toEqual({ ok: true, value: "9849012345" });
    expect(checkValue("mobile", "12345").ok).toBe(false);
  });
  test("pan", () => {
    expect(checkValue("pan", "aklpg 4821 q")).toEqual({ ok: true, value: "AKLPG4821Q" });
    expect(checkValue("pan", "AKLPG48210").ok).toBe(false);
  });
  test("date", () => {
    expect(checkValue("date", "14-8-1971")).toEqual({ ok: true, value: "14/08/1971" });
    expect(checkValue("date", "31/02/1971").ok).toBe(false);
  });
  test("aadhaar checksum", () => {
    expect(checkValue("aadhaar", "2341 2341 2346").ok).toBe(true); // Verhoeff-valid test number
    expect(checkValue("aadhaar", "2341 2341 2345").ok).toBe(false);
  });
  test("ifsc, pin, number, name", () => {
    expect(checkValue("ifsc", "sbin0000952")).toEqual({ ok: true, value: "SBIN0000952" });
    expect(checkValue("pin", "522 002")).toEqual({ ok: true, value: "522002" });
    expect(checkValue("number", "1,80,000")).toEqual({ ok: true, value: "180000" });
    expect(checkValue("name", "లక్ష్మీ").ok).toBe(false);
  });
});

describe("amountInWords", () => {
  test("Indian numbering as banks write it", () => {
    expect(amountInWords(250000)).toBe("Two lakh fifty thousand rupees only");
    expect(amountInWords(300000)).toBe("Three lakh rupees only");
    expect(amountInWords(12_34_56_789)).toBe("Twelve crore thirty four lakh fifty six thousand seven hundred eighty nine rupees only");
    expect(amountInWords(1005)).toBe("One thousand five rupees only");
  });
  test("refuses what a slip cannot hold", () => {
    expect(amountInWords(0)).toBe("");
    expect(amountInWords(12.5)).toBe("");
  });
  test("account numbers", () => {
    expect(checkValue("account", "3154 0100 0078 23")).toEqual({ ok: true, value: "31540100007823" });
    expect(checkValue("account", "1234").ok).toBe(false);
  });
});

describe("short answers", () => {
  test("gender words map to the form's options", () => {
    expect(checkValue("gender", "The girl child")).toEqual({ ok: true, value: "Female" });
    expect(checkValue("gender", "Woman")).toEqual({ ok: true, value: "Female" });
    expect(checkValue("gender", "The man")).toEqual({ ok: true, value: "Male" });
    expect(checkValue("gender", "maybe").ok).toBe(false);
  });
  test("sentences and model chatter are refused in text boxes", () => {
    expect(checkValue("text", "I am his son.").ok).toBe(false);
    expect(checkValue("text", 'The translation of the given Marathi text is: "Cataract"').ok).toBe(false);
    expect(checkValue("text", "He underwent knee replacement surgery.").ok).toBe(false);
    expect(checkValue("text", "Knee replacement")).toEqual({ ok: true, value: "Knee replacement" });
    expect(checkValue("text", "Son")).toEqual({ ok: true, value: "Son" });
  });
});
