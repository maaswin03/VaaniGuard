import { describe, expect, it } from "vitest";
import { autoSos, MISSED_AFTER_SEC, SECOND_MISS_SEC, STILL_AFTER_SEC } from "../rules";
import { classify, SENSORS, type Level, type SensorId } from "../sensors";

const initial = Object.fromEntries(SENSORS.map((s) => [s.id, s.initial])) as Record<SensorId, number>;

function input(overrides: Partial<Record<SensorId, number>> = {}, checkinWaiting = 0, stillFor = 0) {
  const readings = { ...initial, ...overrides };
  const levels = Object.fromEntries(SENSORS.map((s) => [s.id, classify(s, readings[s.id])])) as Record<SensorId, Level>;
  return { levels, readings, checkinWaiting, stillFor };
}

describe("automatic SOS rules (run on the helmet, no network needed)", () => {
  it("stays quiet when every reading is safe and the worker is responsive", () => {
    expect(autoSos(input())).toBeNull();
  });

  it("fires at once when any reading reaches danger level", () => {
    const sos = autoSos(input({ h2s: 16 }));
    expect(sos?.key).toBe("danger:h2s");
    expect(sos?.trigger).toContain("16");
  });

  it("does not fire on a warning reading alone", () => {
    expect(autoSos(input({ ch4: 12 }))).toBeNull();
  });

  it("fires on a warning reading plus a missed check-in", () => {
    expect(autoSos(input({ ch4: 12 }, MISSED_AFTER_SEC))?.key).toBe("warning+checkin");
  });

  it("fires on a warning reading plus no movement", () => {
    expect(autoSos(input({ ch4: 12 }, 0, STILL_AFTER_SEC))?.key).toBe("warning+still");
  });

  it("fires on a missed check-in plus no movement, even with safe readings", () => {
    expect(autoSos(input({}, MISSED_AFTER_SEC, STILL_AFTER_SEC))?.key).toBe("checkin+still");
  });

  it("fires after two missed check-ins in a row", () => {
    expect(autoSos(input({}, MISSED_AFTER_SEC))).toBeNull();
    expect(autoSos(input({}, SECOND_MISS_SEC))?.key).toBe("checkin2");
  });

  it("treats low oxygen as danger", () => {
    expect(autoSos(input({ o2: 16 }))?.key).toBe("danger:o2");
  });
});
