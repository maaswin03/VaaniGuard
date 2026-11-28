import { describe, expect, it } from "vitest";
import { offlineAnswer } from "../agent/offline";

describe("built-in safety answers (no network)", () => {
  it.each([
    ["My partner is not responding", "English"],
    ["என் பார்ட்னர் பதில் சொல்லல", "Tamil"],
    ["मेरा साथी बेहोश है", "Hindi"],
    ["ನನ್ನ ಜೊತೆಗಾರ ಉತ್ತರ ಕೊಡ್ತಿಲ್ಲ", "Kannada"],
    ["నా పార్ట్నర్ జవాబు ఇవ్వట్లేదు", "Telugu"],
  ])("answers an unresponsive partner from SOP section 6: %s (%s)", (text) => {
    const a = offlineAnswer(text);
    expect(a?.section).toBe("6");
    expect(a?.urgent).toBe(true);
  });

  it("answers in all four languages and English, naming the section", () => {
    const a = offlineAnswer("partner collapsed")!;
    for (const lang of ["ta", "hi", "kn", "te", "en"] as const) expect(a.text[lang]).toContain("Section 6");
  });

  it("returns nothing for a question it has no answer for, so it goes to the supervisor", () => {
    expect(offlineAnswer("what time is lunch")).toBeNull();
    expect(offlineAnswer("   ")).toBeNull();
  });
});
