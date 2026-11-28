import { describe, expect, it } from "vitest";
import { classify, limitsError, SENSORS, sensorsWith, worst } from "../sensors";

const def = (id: string) => SENSORS.find((s) => s.id === id)!;

describe("sensor thresholds", () => {
  it("classifies H₂S as safe, warning and danger at its limits", () => {
    expect(classify(def("h2s"), 1)).toBe("safe");
    expect(classify(def("h2s"), 10)).toBe("warning");
    expect(classify(def("h2s"), 15)).toBe("danger");
  });

  it("checks oxygen on the low side", () => {
    const o2 = def("o2");
    expect(classify(o2, 20.9)).toBe("safe");
    expect(classify(o2, o2.lowDanger!)).toBe("danger");
  });

  it("starts every sensor at a safe reading with valid limits", () => {
    for (const s of SENSORS) {
      expect(classify(s, s.initial), s.id).toBe("safe");
      expect(limitsError(s), s.id).toBeNull();
    }
  });

  it("applies a site's own thresholds from Settings", () => {
    const h2s = sensorsWith({ h2s: { highWarn: 5, highDanger: 8 } }).find((s) => s.id === "h2s")!;
    expect(classify(h2s, 6)).toBe("warning");
    expect(classify(h2s, 8)).toBe("danger");
  });

  it("rejects limits that don't increase", () => {
    expect(limitsError({ ...def("h2s"), highWarn: 20, highDanger: 15 })).not.toBeNull();
  });

  it("picks the worst level", () => {
    expect(worst("safe", "warning", "safe")).toBe("warning");
    expect(worst("warning", "danger")).toBe("danger");
    expect(worst()).toBe("safe");
  });
});
