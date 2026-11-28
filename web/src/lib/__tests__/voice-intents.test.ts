import { describe, expect, it } from "vitest";
import { detectIntent } from "../voice";

const said = (transcript: string, english = "") => detectIntent({ transcript, english });

describe("SOS and check-in words (handled on the helmet, never by the AI)", () => {
  it.each([
    ["SOS", "English"],
    ["காப்பாத்துங்க", "Tamil"],
    ["बचाओ", "Hindi"],
    ["ಕಾಪಾಡಿ", "Kannada"],
    ["కాపాడండి", "Telugu"],
  ])("raises SOS for %s (%s)", (text) => {
    expect(said(text)).toBe("sos");
  });

  it.each(["ஓகே", "सब ठीक है", "ಸರಿ", "సరే", "I'm fine"])("answers a check-in for %s", (text) => {
    expect(said(text)).toBe("okay");
  });

  it("puts SOS ahead of okay when both are said", () => {
    expect(said("okay, help me")).toBe("sos");
  });

  it("uses the English translation as well as the transcript", () => {
    expect(said("ஏதோ சொன்னேன்", "please help")).toBe("sos");
  });

  it("leaves everything else to the agent", () => {
    expect(said("joint 2 crack, leak")).toBeNull();
  });
});
