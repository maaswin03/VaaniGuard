import { SENSORS, type Level, type SensorId } from "./sensors";

// Escalation rules that run on the helmet itself, so they keep working with no network.

export const MISSED_AFTER_SEC = 30; // first unanswered check-in: alert the supervisor and ask again
export const SECOND_MISS_SEC = 60; // second unanswered check-in: SOS (SOP 4.1)
export const STILL_AFTER_SEC = 20; // no movement for this long counts as "no movement"

export interface RuleInput {
  levels: Record<SensorId, Level>;
  readings: Record<SensorId, number>;
  checkinWaiting: number; // seconds since the check-in was asked, 0 when none is pending
  stillFor: number; // seconds without movement, 0 while moving
}

export interface AutoSos {
  key: string;
  trigger: string;
  sensor?: SensorId;
}

export const AUTO_SOS_RULES = [
  "Any reading at danger level",
  "A warning reading and a missed check-in",
  `A warning reading and no movement for ${STILL_AFTER_SEC}\u00a0s`,
  "A missed check-in and no movement",
  "Two missed check-ins in a row",
];

// Returns why SOS should be sent now, or null if no rule applies.
export function autoSos({ levels, readings, checkinWaiting, stillFor }: RuleInput): AutoSos | null {
  const danger = SENSORS.find((s) => levels[s.id] === "danger");
  if (danger) {
    return {
      key: `danger:${danger.id}`,
      trigger: `${danger.label} at danger level (${readings[danger.id]} ${danger.unit})`,
      sensor: danger.id,
    };
  }
  const warnings = SENSORS.filter((s) => levels[s.id] === "warning").map((s) => s.label);
  const missed = checkinWaiting >= MISSED_AFTER_SEC;
  const still = stillFor >= STILL_AFTER_SEC;
  const warned = warnings.length ? `${warnings.join(", ")} at warning level` : "";
  if (warned && missed) return { key: "warning+checkin", trigger: `${warned} and no reply to check-in` };
  if (warned && still) return { key: "warning+still", trigger: `${warned} and no movement for ${Math.round(stillFor)} s` };
  if (missed && still) return { key: "checkin+still", trigger: "No reply to check-in and no movement" };
  if (checkinWaiting >= SECOND_MISS_SEC) return { key: "checkin2", trigger: "No reply to two check-ins" };
  return null;
}
