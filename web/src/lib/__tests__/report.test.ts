import { describe, expect, it } from "vitest";
import { answerFor, EMPTY_DRAFT, groundDraft, isDifferentDefect, mergeDraft, missingFields } from "../agent/report";

describe("voice report follow-ups", () => {
  it("asks what the problem is, where, and whether it leaks", () => {
    expect(missingFields(EMPTY_DRAFT)).toEqual(["defect", "joint", "leak"]);
  });

  it("asks for a size only when the defect has one, like a crack", () => {
    expect(missingFields({ ...EMPTY_DRAFT, defect: "crack", joint: "2", leak: true })).toEqual(["size"]);
  });

  it("stops asking for a field the worker doesn't know", () => {
    expect(missingFields({ ...EMPTY_DRAFT, defect: "crack", joint: "2", leak: true }, ["size"])).toEqual([]);
  });

  it("merges answers across turns without losing earlier fields", () => {
    const d = mergeDraft(mergeDraft(EMPTY_DRAFT, { defect: "crack", joint: "2" }), { size: "10 cm" });
    expect(d).toMatchObject({ defect: "crack", joint: "2", size: "10 cm" });
  });
});

describe("short answers read on the helmet, without the AI", () => {
  it("reads a size in Tamil words", () => {
    expect(answerFor("size", "பத்து சென்டிமீட்டர்", "")).toEqual({ size: "10 cm" });
  });

  it("reads yes and no for leaking in several languages", () => {
    expect(answerFor("leak", "இல்ல", "")).toEqual({ leak: false });
    expect(answerFor("leak", "हाँ", "")).toEqual({ leak: true });
    expect(answerFor("leak", "ಇಲ್ಲ", "")).toEqual({ leak: false });
    expect(answerFor("leak", "అవును", "")).toEqual({ leak: true });
  });

  it("skips the question when the worker doesn't know", () => {
    expect(answerFor("size", "தெரியல", "")).toBe("skip");
    expect(answerFor("size", "पता नहीं", "")).toBe("skip");
  });

  it("hands a sentence about another joint back to the agent", () => {
    expect(answerFor("size", "joint 3 la crack", "")).toBeNull();
  });
});

describe("keeping only what the worker actually said", () => {
  it("drops fields the model invented", () => {
    const heard = { location: "MH-14", joint: "2", defect: "crack", size: "10 cm", leak: false };
    const kept = groundDraft(heard, "joint 2 crack", "joint 2 crack", null);
    expect(kept).toMatchObject({ joint: "2", defect: "crack", size: null, leak: null, location: null });
  });

  it("keeps the field the helmet just asked about", () => {
    const heard = { ...EMPTY_DRAFT, leak: true };
    expect(groundDraft(heard, "ஆமா", "yes", "leak").leak).toBe(true);
  });

  it("notices a different joint as a new defect", () => {
    const pending = { ...EMPTY_DRAFT, defect: "crack", joint: "2" };
    expect(isDifferentDefect(pending, { ...EMPTY_DRAFT, joint: "3" })).toBe(true);
    expect(isDifferentDefect(pending, { ...EMPTY_DRAFT, joint: "2" })).toBe(false);
  });
});
